
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "attendance_exceptions": {
                  Row: {
                    "accuracy_m": number | null,"attempted_at": string,"attempted_by": string | null,"attempted_by_name": string | null,"blocked": boolean,"distance_m": number | null,"district_id": string,"geofence_radius_m": number | null,"id": string,"latitude": number | null,"location_mocked": boolean | null,"longitude": number | null,"organisation_id": string,"reason": string,"school_id": string,"session_date": string,"session_id": string | null,"unit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m"?: number | null,"attempted_at"?: string,"attempted_by"?: string | null,"attempted_by_name"?: string | null,"blocked": boolean,"distance_m"?: number | null,"district_id": string,"geofence_radius_m"?: number | null,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id": string,"reason": string,"school_id": string,"session_date": string,"session_id"?: string | null,"unit_id": string
                  }
                  Update: {
                    "accuracy_m"?: number | null,"attempted_at"?: string,"attempted_by"?: string | null,"attempted_by_name"?: string | null,"blocked"?: boolean,"distance_m"?: number | null,"district_id"?: string,"geofence_radius_m"?: number | null,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id"?: string,"reason"?: string,"school_id"?: string,"session_date"?: string,"session_id"?: string | null,"unit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_exceptions_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "attendance_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_exceptions_unit_in_school"
      columns: ["organisation_id","district_id","school_id","unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["organisation_id","district_id","school_id","id"]
    }
                  ]
                },"attendance_records": {
                  Row: {
                    "corrected_at": string | null,"corrected_by": string | null,"correction_reason": string | null,"id": string,"member_id": string,"session_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "corrected_at"?: string | null,"corrected_by"?: string | null,"correction_reason"?: string | null,"id"?: string,"member_id": string,"session_id": string,"status": string
                  }
                  Update: {
                    "corrected_at"?: string | null,"corrected_by"?: string | null,"correction_reason"?: string | null,"id"?: string,"member_id"?: string,"session_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_records_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_records_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "attendance_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_sessions": {
                  Row: {
                    "accuracy_m": number | null,"device_info": string | null,"device_time": string | null,"distance_m": number | null,"district_id": string,"geofence_latitude": number | null,"geofence_longitude": number | null,"geofence_radius_m": number | null,"geofence_result": string,"id": string,"latitude": number | null,"location_mocked": boolean | null,"longitude": number | null,"organisation_id": string,"school_id": string,"session_date": string,"submitted_at": string,"submitted_by": string | null,"submitted_by_name": string | null,"title": string,"unit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m"?: number | null,"device_info"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"district_id": string,"geofence_latitude"?: number | null,"geofence_longitude"?: number | null,"geofence_radius_m"?: number | null,"geofence_result": string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id": string,"school_id": string,"session_date": string,"submitted_at"?: string,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"title": string,"unit_id": string
                  }
                  Update: {
                    "accuracy_m"?: number | null,"device_info"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"district_id"?: string,"geofence_latitude"?: number | null,"geofence_longitude"?: number | null,"geofence_radius_m"?: number | null,"geofence_result"?: string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id"?: string,"school_id"?: string,"session_date"?: string,"submitted_at"?: string,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"title"?: string,"unit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_sessions_unit_in_school"
      columns: ["organisation_id","district_id","school_id","unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["organisation_id","district_id","school_id","id"]
    }
                  ]
                },"attendance_settings": {
                  Row: {
                    "default_radius_m": number,"geofence_mode": string,"late_submission_days": number,"organisation_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "default_radius_m"?: number,"geofence_mode"?: string,"late_submission_days"?: number,"organisation_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "default_radius_m"?: number,"geofence_mode"?: string,"late_submission_days"?: number,"organisation_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_settings_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: true
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string,"id": string,"occurred_at": string,"organisation_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type": string,"id"?: string,"occurred_at"?: string,"organisation_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"occurred_at"?: string,"organisation_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"districts": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"name": string,"organisation_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"name": string,"organisation_id": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"name"?: string,"organisation_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "districts_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"member_contacts": {
                  Row: {
                    "address": string | null,"emergency_contact_name": string | null,"emergency_contact_phone": string | null,"guardian_name": string | null,"guardian_phone": string | null,"guardian_relationship": string | null,"member_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"guardian_relationship"?: string | null,"member_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"emergency_contact_name"?: string | null,"emergency_contact_phone"?: string | null,"guardian_name"?: string | null,"guardian_phone"?: string | null,"guardian_relationship"?: string | null,"member_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_contacts_member_id_fkey"
      columns: ["member_id"]
isOneToOne: true
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "academic_year": string | null,"class_name": string | null,"consent_given_by": string,"consent_recorded_at": string,"consent_recorded_by": string | null,"created_at": string,"created_by": string | null,"date_of_birth": string,"district_id": string,"full_name": string,"gender": string,"id": string,"joined_on": string,"member_code": string,"organisation_id": string,"school_id": string,"section": string | null,"status": string,"unit_id": string,"updated_at": string,"updated_by": string | null,"user_id": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year"?: string | null,"class_name"?: string | null,"consent_given_by": string,"consent_recorded_at"?: string,"consent_recorded_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth": string,"district_id": string,"full_name": string,"gender": string,"id"?: string,"joined_on"?: string,"member_code": string,"organisation_id": string,"school_id": string,"section"?: string | null,"status"?: string,"unit_id": string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "academic_year"?: string | null,"class_name"?: string | null,"consent_given_by"?: string,"consent_recorded_at"?: string,"consent_recorded_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string,"district_id"?: string,"full_name"?: string,"gender"?: string,"id"?: string,"joined_on"?: string,"member_code"?: string,"organisation_id"?: string,"school_id"?: string,"section"?: string | null,"status"?: string,"unit_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_unit_in_school"
      columns: ["organisation_id","district_id","school_id","unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["organisation_id","district_id","school_id","id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"entity_id": string | null,"entity_type": string | null,"id": string,"kind": string,"link": string | null,"organisation_id": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"kind": string,"link"?: string | null,"organisation_id": string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: string,"kind"?: string,"link"?: string | null,"organisation_id"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"organisations": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"permissions": {
                  Row: {
                    "code": string,"created_at": string,"description": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"description": string,"id"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"description"?: string,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"must_change_password": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"must_change_password"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"must_change_password"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"role_permissions": {
                  Row: {
                    "created_at": string,"permission_id": string,"role_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"permission_id": string,"role_id": string
                  }
                  Update: {
                    "created_at"?: string,"permission_id"?: string,"role_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_id_fkey"
      columns: ["permission_id"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "role_permissions_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"name": string,"scope_level": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"name": string,"scope_level": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"name"?: string,"scope_level"?: string
                  }
                  Relationships: [
                    
                  ]
                },"schools": {
                  Row: {
                    "address": string | null,"approved_at": string | null,"approved_by": string | null,"attendance_radius_m": number | null,"board": string | null,"code": string,"contact_email": string | null,"contact_phone": string | null,"coordinator_name": string | null,"created_at": string,"created_by": string | null,"district_id": string,"hsgauid": string | null,"id": string,"latitude": number | null,"longitude": number | null,"mandal": string | null,"mou_date": string | null,"mou_number": string | null,"name": string,"organisation_id": string,"pin_code": string | null,"principal_name": string | null,"status": string,"udise_code": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"attendance_radius_m"?: number | null,"board"?: string | null,"code": string,"contact_email"?: string | null,"contact_phone"?: string | null,"coordinator_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"district_id": string,"hsgauid"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"mandal"?: string | null,"mou_date"?: string | null,"mou_number"?: string | null,"name": string,"organisation_id": string,"pin_code"?: string | null,"principal_name"?: string | null,"status"?: string,"udise_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"attendance_radius_m"?: number | null,"board"?: string | null,"code"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"coordinator_name"?: string | null,"created_at"?: string,"created_by"?: string | null,"district_id"?: string,"hsgauid"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"mandal"?: string | null,"mou_date"?: string | null,"mou_number"?: string | null,"name"?: string,"organisation_id"?: string,"pin_code"?: string | null,"principal_name"?: string | null,"status"?: string,"udise_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "schools_district_belongs_to_organisation"
      columns: ["organisation_id","district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["organisation_id","id"]
    }
                  ]
                },"units": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"district_id": string,"id": string,"name": string,"organisation_id": string,"school_id": string,"updated_at": string,"updated_by": string | null,"wing": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"district_id": string,"id"?: string,"name": string,"organisation_id": string,"school_id": string,"updated_at"?: string,"updated_by"?: string | null,"wing"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"district_id"?: string,"id"?: string,"name"?: string,"organisation_id"?: string,"school_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"wing"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "units_school_belongs_to_organisation_and_district"
      columns: ["organisation_id","district_id","school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["organisation_id","district_id","id"]
    }
                  ]
                },"user_assignments": {
                  Row: {
                    "created_at": string,"district_id": string | null,"id": string,"organisation_id": string,"role_id": string,"school_id": string | null,"unit_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"district_id"?: string | null,"id"?: string,"organisation_id": string,"role_id": string,"school_id"?: string | null,"unit_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"district_id"?: string | null,"id"?: string,"organisation_id"?: string,"role_id"?: string,"school_id"?: string | null,"unit_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_assignments_district_in_organisation"
      columns: ["organisation_id","district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["organisation_id","id"]
    },{
      foreignKeyName: "user_assignments_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_assignments_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_assignments_school_in_district"
      columns: ["organisation_id","district_id","school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["organisation_id","district_id","id"]
    },{
      foreignKeyName: "user_assignments_unit_in_school"
      columns: ["organisation_id","district_id","school_id","unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["organisation_id","district_id","school_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "approve_school":
{ Args: { "p_school_id": string }; Returns: string
                           },
"assign_role":
{ Args: { "p_district_id"?: string,"p_organisation_id": string,"p_role_code": string,"p_school_id"?: string,"p_unit_id"?: string,"p_user_id": string }; Returns: string
                           },
"attendance_context":
{ Args: { "p_unit_id": string }; Returns: Json
                           },
"attendance_percentages":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "absent": number,"full_name": string,"member_code": string,"member_id": string,"on_leave": number,"percentage": number,"present": number,"unit_id": string
            }[]
                           },
"attendance_session_summaries":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "absent": number,"corrected": number,"distance_m": number,"geofence_result": string,"id": string,"on_leave": number,"present": number,"school_id": string,"session_date": string,"submitted_at": string,"submitted_by_name": string,"title": string,"unit_id": string
            }[]
                           },
"attendance_today":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_members": number,"geofence_result": string,"school_name": string,"session_id": string,"submitted_at": string,"unit_id": string,"unit_name": string
            }[]
                           },
"can_manage_users":
{ Args: { "p_organisation_id": string }; Returns: boolean
                           },
"complete_password_change":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"correct_attendance":
{ Args: { "p_reason": string,"p_record_id": string,"p_status": string }; Returns: undefined
                           },
"create_district":
{ Args: { "p_code": string,"p_name": string,"p_organisation_id": string }; Returns: string
                           },
"create_member":
{ Args: { "p_consent_confirmed": boolean,"p_contacts": Json,"p_details": Json,"p_unit_id": string }; Returns: string
                           },
"create_school":
{ Args: { "p_district_id": string,"p_organisation_id": string,"p_profile": Json }; Returns: string
                           },
"create_unit":
{ Args: { "p_code": string,"p_name": string,"p_school_id": string,"p_wing": string }; Returns: string
                           },
"get_member_contacts":
{ Args: { "p_member_id": string }; Returns: Json
                           },
"link_member_account":
{ Args: { "p_actor_user_id": string,"p_member_id": string,"p_user_id": string }; Returns: undefined
                           },
"list_organisation_users":
{ Args: { "p_organisation_id": string }; Returns: {
              "assigned_at": string,"assignment_id": string,"display_name": string,"district_name": string,"email": string,"is_active": boolean,"role_code": string,"role_name": string,"school_name": string,"unit_name": string,"user_id": string
            }[]
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: number
                           },
"member_login_target":
{ Args: { "p_member_id": string }; Returns: {
              "full_name": string,"has_login": boolean,"member_code": string,"organisation_id": string
            }[]
                           },
"my_member_record":
{ Args: Record<PropertyKey, never>; Returns: {
              "district_name": string,"full_name": string,"joined_on": string,"member_code": string,"school_name": string,"status": string,"unit_name": string,"unit_wing": string,"valid_until": string
            }[]
                           },
"revoke_role":
{ Args: { "p_assignment_id": string }; Returns: undefined
                           },
"submit_attendance":
{ Args: { "p_location": Json,"p_records": Json,"p_session_date": string,"p_title": string,"p_unit_id": string }; Returns: Json
                           },
"update_attendance_settings":
{ Args: { "p_default_radius_m": number,"p_geofence_mode": string,"p_late_submission_days": number,"p_organisation_id": string }; Returns: undefined
                           },
"update_district":
{ Args: { "p_code": string,"p_district_id": string,"p_name": string }; Returns: undefined
                           },
"update_member":
{ Args: { "p_details": Json,"p_member_id": string }; Returns: undefined
                           },
"update_member_contacts":
{ Args: { "p_contacts": Json,"p_member_id": string }; Returns: undefined
                           },
"update_school":
{ Args: { "p_profile": Json,"p_school_id": string }; Returns: undefined
                           },
"update_unit":
{ Args: { "p_code": string,"p_name": string,"p_unit_id": string,"p_wing": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
