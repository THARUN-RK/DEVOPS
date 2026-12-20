export const EDUCATION_LEVELS = [
  'High School',
  'Diploma',
  'Undergraduate',
  'Engineering',
  'Postgraduate',
  'PhD',
] as const

export type EducationLevel = (typeof EDUCATION_LEVELS)[number]

export interface StudyYearOption {
  label: string
  value: number
}

export const COURSES_BY_EDUCATION_LEVEL: Record<string, string[]> = {
  'High School': ['Science', 'Commerce', 'Arts', 'Computer Science'],
  Diploma: [
    'Computer Science Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electrical Engineering',
    'Electronics Engineering',
  ],
  Undergraduate: [
    'B.A.',
    'B.Com.',
    'B.Sc.',
    'BCA',
    'BBA',
    'B.E.',
    'B.Tech',
    'B.Pharm',
    'Other',
  ],
  Engineering: [
    'Computer Science Engineering',
    'Information Science Engineering',
    'Artificial Intelligence and Machine Learning',
    'Data Science',
    'Electronics and Communication',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electrical Engineering',
  ],
  Postgraduate: ['M.A.', 'M.Com.', 'M.Sc.', 'MCA', 'MBA', 'M.E.', 'M.Tech', 'Other'],
  PhD: ['Engineering', 'Science', 'Arts', 'Commerce', 'Management', 'Other'],
}

export const STUDY_YEARS_BY_EDUCATION_LEVEL: Record<string, StudyYearOption[]> = {
  'High School': [
    { label: 'Class 9', value: 9 },
    { label: 'Class 10', value: 10 },
    { label: 'Class 11', value: 11 },
    { label: 'Class 12', value: 12 },
  ],
  Diploma: [
    { label: '1st Year', value: 1 },
    { label: '2nd Year', value: 2 },
    { label: '3rd Year', value: 3 },
  ],
  Undergraduate: [
    { label: '1st Year', value: 1 },
    { label: '2nd Year', value: 2 },
    { label: '3rd Year', value: 3 },
    { label: '4th Year', value: 4 },
  ],
  Engineering: [
    { label: '1st Year', value: 1 },
    { label: '2nd Year', value: 2 },
    { label: '3rd Year', value: 3 },
    { label: '4th Year', value: 4 },
  ],
  Postgraduate: [
    { label: '1st Year', value: 1 },
    { label: '2nd Year', value: 2 },
  ],
  PhD: [
    { label: 'Year 1', value: 1 },
    { label: 'Year 2', value: 2 },
    { label: 'Year 3', value: 3 },
    { label: 'Year 4', value: 4 },
    { label: 'Year 5 or Above', value: 5 },
  ],
}

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const

export const UNION_TERRITORIES = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const

export const CATEGORY_OPTIONS = [
  'General',
  'OBC',
  'SC',
  'ST',
  'EWS',
  'Minority',
  'Prefer not to say',
] as const

export const GENDER_OPTIONS = [
  'Male',
  'Female',
  'Other',
  'Prefer not to say',
] as const

export function getCoursesForLevel(level: string): string[] {
  return COURSES_BY_EDUCATION_LEVEL[level] || []
}

export function getStudyYearsForLevel(level: string): StudyYearOption[] {
  return STUDY_YEARS_BY_EDUCATION_LEVEL[level] || []
}

export interface SelectOption {
  label: string
  value: string
  group?: string
}

export const LOCATION_SELECT_OPTIONS: SelectOption[] = [
  ...INDIAN_STATES.map((s) => ({ label: s, value: s, group: 'States (28)' })),
  ...UNION_TERRITORIES.map((ut) => ({ label: ut, value: ut, group: 'Union Territories (8)' })),
]

export function filterSelectOptions(options: SelectOption[], query: string): SelectOption[] {
  const q = query.trim().toLowerCase()
  if (!q) return options
  return options.filter(
    (opt) => opt.label.toLowerCase().includes(q) || (opt.group || '').toLowerCase().includes(q),
  )
}
