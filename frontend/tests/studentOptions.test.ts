import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CATEGORY_OPTIONS,
  EDUCATION_LEVELS,
  filterSelectOptions,
  GENDER_OPTIONS,
  getCoursesForLevel,
  getStudyYearsForLevel,
  INDIAN_STATES,
  LOCATION_SELECT_OPTIONS,
  UNION_TERRITORIES,
} from '../src/lib/studentOptions.ts'

test('includes all 28 Indian states and 8 Union Territories without duplicates', () => {
  assert.equal(INDIAN_STATES.length, 28)
  assert.equal(UNION_TERRITORIES.length, 8)
  assert.equal(LOCATION_SELECT_OPTIONS.length, 36)
  const unique = new Set(LOCATION_SELECT_OPTIONS.map((o) => o.value))
  assert.equal(unique.size, 36)
})

test('dynamic course options match every education level', () => {
  assert.equal(EDUCATION_LEVELS.length, 6)
  assert.ok(getCoursesForLevel('Engineering').includes('Artificial Intelligence and Machine Learning'))
  assert.ok(getCoursesForLevel('Undergraduate').includes('B.Tech'))
  assert.ok(getCoursesForLevel('High School').includes('Computer Science'))
  assert.ok(getCoursesForLevel('Diploma').includes('Civil Engineering'))
  assert.ok(getCoursesForLevel('Postgraduate').includes('MCA'))
  assert.ok(getCoursesForLevel('PhD').includes('Management'))
  assert.deepEqual(getCoursesForLevel('Unknown'), [])
})

test('dynamic study year options match every education level including Class 9-12', () => {
  assert.deepEqual(
    getStudyYearsForLevel('High School').map((y) => y.label),
    ['Class 9', 'Class 10', 'Class 11', 'Class 12'],
  )
  assert.equal(getStudyYearsForLevel('High School')[3].value, 12)
  assert.equal(getStudyYearsForLevel('Diploma').length, 3)
  assert.equal(getStudyYearsForLevel('Undergraduate').length, 4)
  assert.equal(getStudyYearsForLevel('Engineering').length, 4)
  assert.equal(getStudyYearsForLevel('Postgraduate').length, 2)
  assert.equal(getStudyYearsForLevel('PhD')[4].label, 'Year 5 or Above')
})

test('location search filters states and union territories case-insensitively', () => {
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, 'karn').length, 1)
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, 'karn')[0].value, 'Karnataka')
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, 'delhi')[0].value, 'Delhi')
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, 'union').length, 8)
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, '').length, 36)
  assert.equal(filterSelectOptions(LOCATION_SELECT_OPTIONS, 'nonexistent-xyz').length, 0)
})

test('category and gender options include expected entries', () => {
  assert.ok(CATEGORY_OPTIONS.includes('General'))
  assert.ok(CATEGORY_OPTIONS.includes('OBC'))
  assert.ok(CATEGORY_OPTIONS.includes('EWS'))
  assert.ok(CATEGORY_OPTIONS.includes('Prefer not to say'))
  assert.deepEqual([...GENDER_OPTIONS], ['Male', 'Female', 'Other', 'Prefer not to say'])
})
