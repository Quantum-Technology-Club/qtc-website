import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_CLASSROOM_COURSES_SCOPE,
  GOOGLE_CLASSROOM_ROSTERS_SCOPE,
  GOOGLE_MEET_SPACE_SCOPE,
  GOOGLE_WORKSPACE_LEAD_SCOPES,
  parseGrantedGoogleScopes,
} from '@/lib/auth-helpers'
import {
  createClassroomCourse,
  deleteClassroomCourse,
  inviteStudentToClassroom,
  listTeacherClassroomCourses,
  updateClassroomCourse,
} from '@/lib/google-classroom'
import {
  createMeetSpace,
  endMeetActiveConference,
  getMeetSpace,
  normalizeMeetSpaceName,
  updateMeetSpace,
} from '@/lib/google-meet'
import {
  createOrUpdateCanonicalCalendarEvent,
  deleteGoogleCalendarEvent,
  getGoogleCalendarEvent,
} from '@/lib/google-calendar'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('parseGrantedGoogleScopes', () => {
  it('parses space- or comma-delimited Google OAuth scopes accurately', () => {
    const empty = parseGrantedGoogleScopes(null)
    assert.deepEqual(empty, {
      calendar: false,
      classroomCourses: false,
      classroomRosters: false,
      meetSpaces: false,
    })

    const full = parseGrantedGoogleScopes(GOOGLE_WORKSPACE_LEAD_SCOPES.join(','))
    assert.deepEqual(full, {
      calendar: true,
      classroomCourses: true,
      classroomRosters: true,
      meetSpaces: true,
    })

    const partial = parseGrantedGoogleScopes(
      `openid email ${GOOGLE_CALENDAR_SCOPE} ${GOOGLE_MEET_SPACE_SCOPE}`,
    )
    assert.equal(partial.calendar, true)
    assert.equal(partial.meetSpaces, true)
    assert.equal(partial.classroomCourses, false)
    assert.equal(partial.classroomRosters, false)
  })
})

describe('Google Classroom Course CRUD', () => {
  it('creates course as PROVISIONED and promotes to ACTIVE when allowed', async () => {
    const calls: Array<{ url: string; method: string; body: unknown }> = []
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : null
      calls.push({ url, method, body })

      if (method === 'POST' && url.endsWith('/v1/courses')) {
        return jsonResponse({
          id: 'course-123',
          name: body.name,
          section: body.section,
          courseState: 'PROVISIONED',
          alternateLink: 'https://classroom.google.com/c/course-123',
          enrollmentCode: 'qtc7x9a',
        })
      }
      if (method === 'PATCH' && url.includes('/v1/courses/course-123?updateMask=courseState')) {
        return jsonResponse({
          id: 'course-123',
          name: '[QTC · Q1] VQA',
          section: 'Winter 2026–27',
          courseState: 'ACTIVE',
          alternateLink: 'https://classroom.google.com/c/course-123',
          enrollmentCode: 'qtc7x9a',
        })
      }
      return jsonResponse({}, 404)
    }

    const course = await createClassroomCourse(
      'u1',
      { name: '[QTC · Q1] VQA', section: 'Winter 2026–27', description: 'VQE benchmarks' },
      { accessTokenOverride: 'tok', fetchImpl: mockFetch },
    )

    assert.equal(calls.length, 2)
    assert.equal((calls[0].body as { courseState: string }).courseState, 'PROVISIONED')
    assert.equal(course.courseState, 'ACTIVE')
    assert.equal(course.enrollmentCode, 'qtc7x9a')
    assert.equal(course.alternateLink, 'https://classroom.google.com/c/course-123')
  })

  it('keeps PROVISIONED course cleanly when consumer @gmail.com returns 403 on auto-activate', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const method = init?.method ?? 'GET'
      if (method === 'POST') {
        return jsonResponse({
          id: 'course-gmail',
          name: 'QTC Track',
          courseState: 'PROVISIONED',
          alternateLink: 'https://classroom.google.com/c/course-gmail',
          enrollmentCode: 'abc1234',
        })
      }
      return jsonResponse({ error: { message: 'Accept in UI first' } }, 403)
    }

    const course = await createClassroomCourse(
      'u1',
      { name: 'QTC Track' },
      { accessTokenOverride: 'tok', fetchImpl: mockFetch },
    )

    assert.equal(course.id, 'course-gmail')
    assert.equal(course.courseState, 'PROVISIONED')
  })

  it('lists, updates with exact updateMask, and archives before deleting a course', async () => {
    const calls: Array<{ url: string; method: string }> = []
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      calls.push({ url, method })

      if (method === 'GET' && url.includes('teacherId=me')) {
        return jsonResponse({
          courses: [
            {
              id: 'c-1',
              name: 'QTC Course',
              courseState: 'ACTIVE',
              alternateLink: 'https://classroom.google.com/c/c-1',
            },
          ],
        })
      }
      if (method === 'PATCH' && url.includes('updateMask=name%2CcourseState')) {
        return jsonResponse({
          id: 'c-1',
          name: 'QTC Updated',
          courseState: 'ARCHIVED',
          alternateLink: 'https://classroom.google.com/c/c-1',
        })
      }
      if (method === 'PATCH' && url.includes('updateMask=courseState')) {
        return jsonResponse({ id: 'c-1', courseState: 'ARCHIVED' })
      }
      if (method === 'DELETE' && url.endsWith('/v1/courses/c-1')) {
        return new Response(null, { status: 204 })
      }
      return jsonResponse({}, 404)
    }

    const list = await listTeacherClassroomCourses('u1', {
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(list.length, 1)

    const updated = await updateClassroomCourse(
      'u1',
      'c-1',
      { name: 'QTC Updated', courseState: 'ARCHIVED' },
      { accessTokenOverride: 'tok', fetchImpl: mockFetch },
    )
    assert.equal(updated.name, 'QTC Updated')
    assert.equal(updated.courseState, 'ARCHIVED')

    const deleted = await deleteClassroomCourse('u1', 'c-1', {
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(deleted.deleted, true)
    assert.ok(
      calls.some((c) => c.method === 'PATCH' && c.url.includes('updateMask=courseState')),
    )
    assert.ok(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/v1/courses/c-1')))
  })

  it('handles student invitation success, 409 already invited, and 403 cross-domain gracefully', async () => {
    const okRes = await inviteStudentToClassroom(
      { ownerUserId: 'u1', courseId: 'c-1', studentEmail: 'Student@Example.com' },
      { accessTokenOverride: 'tok', fetchImpl: async () => jsonResponse({ id: 'inv-1' }) },
    )
    assert.equal(okRes.invited, true)

    const dupRes = await inviteStudentToClassroom(
      { ownerUserId: 'u1', courseId: 'c-1', studentEmail: 'student@example.com' },
      { accessTokenOverride: 'tok', fetchImpl: async () => jsonResponse({}, 409) },
    )
    assert.equal(dupRes.invited, true)
    assert.equal(dupRes.alreadyInvited, true)

    const blockedRes = await inviteStudentToClassroom(
      { ownerUserId: 'u1', courseId: 'c-1', studentEmail: 'student@uni.dz' },
      { accessTokenOverride: 'tok', fetchImpl: async () => jsonResponse({}, 403) },
    )
    assert.equal(blockedRes.invited, false)
    assert.match(blockedRes.reason ?? '', /403/)
  })
})

describe('Google Meet REST API v2 Spaces CRUD', () => {
  it('normalizes space names and runs create, get, patch, and endActiveConference', async () => {
    assert.equal(normalizeMeetSpaceName('abc-defg-hij'), 'spaces/abc-defg-hij')
    assert.equal(normalizeMeetSpaceName('spaces/jQCFfuBOdN5z'), 'spaces/jQCFfuBOdN5z')

    const methods: string[] = []
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      methods.push(`${method} ${url}`)

      if (method === 'POST' && url.endsWith('/v2/spaces')) {
        return jsonResponse({
          name: 'spaces/qtc123',
          meetingUri: 'https://meet.google.com/abc-defg-hij',
          meetingCode: 'abc-defg-hij',
          config: { accessType: 'OPEN' },
        })
      }
      if (method === 'GET' && url.endsWith('/v2/spaces/qtc123')) {
        return jsonResponse({
          name: 'spaces/qtc123',
          meetingUri: 'https://meet.google.com/abc-defg-hij',
          meetingCode: 'abc-defg-hij',
          config: { accessType: 'OPEN' },
        })
      }
      if (method === 'PATCH' && url.includes('/v2/spaces/qtc123?updateMask=config.accessType')) {
        return jsonResponse({
          name: 'spaces/qtc123',
          meetingUri: 'https://meet.google.com/abc-defg-hij',
          meetingCode: 'abc-defg-hij',
          config: { accessType: 'RESTRICTED' },
        })
      }
      if (method === 'POST' && url.endsWith('/v2/spaces/qtc123:endActiveConference')) {
        return jsonResponse({})
      }
      return jsonResponse({}, 404)
    }

    const created = await createMeetSpace(
      'u1',
      { accessType: 'OPEN' },
      { accessTokenOverride: 'tok', fetchImpl: mockFetch },
    )
    assert.equal(created.name, 'spaces/qtc123')
    assert.equal(created.meetingCode, 'abc-defg-hij')
    assert.equal(created.accessType, 'OPEN')

    const fetched = await getMeetSpace('u1', 'qtc123', {
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(fetched.meetingUri, 'https://meet.google.com/abc-defg-hij')

    const patched = await updateMeetSpace(
      'u1',
      'spaces/qtc123',
      { accessType: 'RESTRICTED' },
      { accessTokenOverride: 'tok', fetchImpl: mockFetch },
    )
    assert.equal(patched.accessType, 'RESTRICTED')

    const ended = await endMeetActiveConference('u1', 'spaces/qtc123', {
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(ended.ended, true)
    assert.equal(methods.length, 4)
  })
})

describe('Google Calendar Event CRUD', () => {
  it('creates with conferenceDataVersion=1, reads, patches, and deletes (including 410)', async () => {
    const urls: string[] = []
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      urls.push(`${method} ${url}`)

      if (method === 'POST') {
        return jsonResponse({
          id: 'gcal-ev-1',
          htmlLink: 'https://calendar.google.com/event?eid=1',
          hangoutLink: 'https://meet.google.com/xyz-uvwx-yz',
        })
      }
      if (method === 'GET') {
        return jsonResponse({
          id: 'gcal-ev-1',
          summary: '[QTC · Q1] Weekly Sync',
          location: 'Google Meet',
          htmlLink: 'https://calendar.google.com/event?eid=1',
          hangoutLink: 'https://meet.google.com/xyz-uvwx-yz',
          start: { dateTime: '2027-01-10T17:00:00.000Z' },
          end: { dateTime: '2027-01-10T18:00:00.000Z' },
          status: 'confirmed',
        })
      }
      if (method === 'PATCH') {
        return jsonResponse({
          id: 'gcal-ev-1',
          htmlLink: 'https://calendar.google.com/event?eid=1',
        })
      }
      if (method === 'DELETE') {
        return new Response(null, { status: 410 })
      }
      return jsonResponse({}, 404)
    }

    const groupRef = {
      code: 'Q1',
      slug: 'variational-quantum-algorithms',
      title: 'Variational Quantum Algorithms',
      goal: 'Benchmark VQE',
      classroomUrl: 'https://classroom.google.com/c/q1',
      meetUrl: 'https://meet.google.com/q1',
      discordUrl: 'https://discord.com/invite/qtc',
    }
    const eventRef = {
      id: 'sge-1',
      title: 'Weekly Sync',
      description: 'Review ansatz gradients',
      eventType: 'sync',
      startsAt: new Date('2027-01-10T17:00:00.000Z'),
      endsAt: new Date('2027-01-10T18:00:00.000Z'),
      location: 'Google Meet',
    }

    const created = await createOrUpdateCanonicalCalendarEvent({
      userId: 'u1',
      group: groupRef,
      event: eventRef,
      createMeet: true,
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(created.googleEventId, 'gcal-ev-1')
    assert.equal(created.googleMeetLink, 'https://meet.google.com/xyz-uvwx-yz')
    assert.ok(urls[0].includes('conferenceDataVersion=1'))

    const live = await getGoogleCalendarEvent({
      userId: 'u1',
      googleEventId: 'gcal-ev-1',
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(live.summary, '[QTC · Q1] Weekly Sync')
    assert.equal(live.hangoutLink, 'https://meet.google.com/xyz-uvwx-yz')

    const updated = await createOrUpdateCanonicalCalendarEvent({
      userId: 'u1',
      group: groupRef,
      event: { ...eventRef, title: 'Weekly Sync Updated' },
      existingGoogleEventId: 'gcal-ev-1',
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(updated.googleEventId, 'gcal-ev-1')
    assert.ok(urls[2].startsWith('PATCH '))

    const deleted = await deleteGoogleCalendarEvent({
      userId: 'u1',
      googleEventId: 'gcal-ev-1',
      accessTokenOverride: 'tok',
      fetchImpl: mockFetch,
    })
    assert.equal(deleted.deleted, true)
    assert.equal(deleted.alreadyGone, true)
  })
})

describe('Scope constants integrity', () => {
  it('includes all required Google Workspace lead scopes', () => {
    assert.ok(GOOGLE_WORKSPACE_LEAD_SCOPES.includes(GOOGLE_CALENDAR_SCOPE))
    assert.ok(GOOGLE_WORKSPACE_LEAD_SCOPES.includes(GOOGLE_CLASSROOM_COURSES_SCOPE))
    assert.ok(GOOGLE_WORKSPACE_LEAD_SCOPES.includes(GOOGLE_CLASSROOM_ROSTERS_SCOPE))
    assert.ok(GOOGLE_WORKSPACE_LEAD_SCOPES.includes(GOOGLE_MEET_SPACE_SCOPE))
  })
})
