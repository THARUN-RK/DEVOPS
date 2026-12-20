export type UserRole = 'student' | 'admin'
export type ProviderType = 'Government' | 'Private' | 'Corporate'
export type EligibleGender = 'All' | 'Female' | 'Male' | 'Other'

export interface User {
  id: number
  full_name: string
  email: string
  role: UserRole
  created_at: string
}

export interface StudentProfile {
  name: string
  email: string
  role: UserRole
  college: string | null
  course: string | null
  education_level: string | null
  study_year: number | null
  state: string | null
  annual_income: number | null
  academic_percentage: number | null
  scholarship_category: string | null
  gender: string | null
}

export type ApplicationStatus =
  | 'Interested'
  | 'Planning to Apply'
  | 'Applied'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Interested',
  'Planning to Apply',
  'Applied',
  'Under Review',
  'Approved',
  'Rejected',
]

export const SCHOLARSHIP_CATEGORIES = [
  'General',
  'OBC',
  'SC',
  'ST',
  'EWS',
  'Minority',
]

export interface Scholarship {
  id: number
  title: string
  organization: string
  provider_type: ProviderType
  official_source: string
  description: string
  amount: number
  education_level: string
  eligible_courses: string
  eligible_states: string
  eligible_categories: string
  eligible_gender: EligibleGender
  maximum_income: number | null
  minimum_percentage: number | null
  eligibility_details: string
  required_documents: string
  application_deadline: string | null
  official_url: string
  verification_status: string
  last_verified_at: string | null
  is_published: boolean
  featured: boolean
  created_at: string
  days_left?: number | null
  eligibility_hint?: string
  match_score?: number
  match_reasons?: string[]
  is_saved?: boolean
  application?: {
    id: number
    status: ApplicationStatus
    application_date: string | null
    notes: string | null
  } | null
  application_count?: number
  saved_count?: number
}

export interface ScholarshipStats {
  total: number
  government: number
  private: number
  corporate: number
  verified: number
  demo: number
  upcoming_deadlines: number
  total_award_pool: number
  sources: string[]
}

export interface PortalStatus {
  name: string
  provider_type: string
  url: string
  integration_mode: string
  api_status: string
  record_count: number
  verified_count: number
}

export interface SourcesStatusResponse {
  total_published: number
  portals: PortalStatus[]
}

export interface ScholarshipListResponse {
  items: Scholarship[]
  total: number
  page: number
  page_size: number
}

export interface FilterOptions {
  provider_types: string[]
  education_levels: string[]
  states: string[]
  courses: string[]
  categories: string[]
  official_sources: string[]
}

export interface EligibilityMatch {
  scholarship: Scholarship
  result: 'Eligible' | 'Needs more information' | 'Not eligible'
  reason: string
  matched_criteria: string[]
  unmet_criteria: string[]
  pending_criteria: string[]
}

export interface EligibilityResponse {
  result: string
  reason: string
  disclaimer: string
  summary: {
    eligible: number
    needs_info: number
    not_eligible: number
  }
  matches: EligibilityMatch[]
}

export interface ApplicationItem {
  id: number
  scholarship: Scholarship
  status: ApplicationStatus
  application_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface StudentDashboard {
  total_available: number
  eligible_scholarships: number
  saved_scholarships: number
  total_applications: number
  applications_in_progress: number
  applications_approved: number
  upcoming_deadlines: number
  profile_completion: number
  recommendation_engine: string
  status_breakdown: { status: string; count: number }[]
  upcoming_deadlines_list: Scholarship[]
  recent: Scholarship[]
  recommended: Scholarship[]
}

export interface AdminDashboard {
  users: number
  students: number
  admins: number
  scholarships: number
  published: number
  drafts: number
  government: number
  private: number
  corporate: number
  verified: number
  demo: number
  expired: number
  applications: number
  saved_total: number
  expiring_30_days: number
  applications_by_status: { status: string; count: number }[]
  scholarships_by_level: { level: string; count: number }[]
  scholarships_by_provider: { provider: string; count: number }[]
}

export interface AdminUser {
  id: number
  full_name: string
  email: string
  role: UserRole
  created_at: string
  college: string | null
  course: string | null
  state: string | null
  saved_count: number
  application_count: number
}

export interface AdminApplication {
  id: number
  student_name: string
  student_email: string
  scholarship_id: number
  scholarship_title: string
  status: ApplicationStatus
  application_date: string | null
  updated_at: string
}
