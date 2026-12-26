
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
            "attendance_settings": {
                  Row: {
                    "default_radius_m": number,"geofence_mode": string,"organisation_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "default_radius_m"?: number,"geofence_mode"?: string,"organisation_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "default_radius_m"?: number,"geofence_mode"?: string,"organisation_id"?: string,"updated_at"?: string,"updated_by"?: string | null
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
                },"badges": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"description": string | null,"id": string,"name": string,"organisation_id": string,"requires_approval": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"organisation_id": string,"requires_approval"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"organisation_id"?: string,"requires_approval"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "badges_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"certificate_templates": {
                  Row: {
                    "active": boolean,"body": string,"created_at": string,"id": string,"level_id": string,"organisation_id": string,"requires_approval": boolean,"signatory_designation": string | null,"signatory_name": string | null,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"body": string,"created_at"?: string,"id"?: string,"level_id": string,"organisation_id": string,"requires_approval"?: boolean,"signatory_designation"?: string | null,"signatory_name"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"body"?: string,"created_at"?: string,"id"?: string,"level_id"?: string,"organisation_id"?: string,"requires_approval"?: boolean,"signatory_designation"?: string | null,"signatory_name"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certificate_templates_level_id_fkey"
      columns: ["level_id"]
isOneToOne: true
      referencedRelation: "training_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificate_templates_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"certificates": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"approved_by_name": string | null,"certificate_number": string | null,"completion_date": string,"decision_note": string | null,"id": string,"issued_on": string | null,"level_id": string,"member_id": string,"organisation_id": string,"recommendation_note": string | null,"recommended_at": string,"recommended_by": string | null,"recommended_by_name": string | null,"replaces_id": string | null,"revocation_reason": string | null,"revoked_at": string | null,"revoked_by": string | null,"revoked_by_name": string | null,"snapshot": Json | null,"status": string,"updated_at": string,"updated_by": string | null,"verification_token": string | null,"verified_at": string | null,"verified_by": string | null,"verified_by_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"approved_by_name"?: string | null,"certificate_number"?: string | null,"completion_date": string,"decision_note"?: string | null,"id"?: string,"issued_on"?: string | null,"level_id": string,"member_id": string,"organisation_id": string,"recommendation_note"?: string | null,"recommended_at"?: string,"recommended_by"?: string | null,"recommended_by_name"?: string | null,"replaces_id"?: string | null,"revocation_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"revoked_by_name"?: string | null,"snapshot"?: Json | null,"status": string,"updated_at"?: string,"updated_by"?: string | null,"verification_token"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"approved_by_name"?: string | null,"certificate_number"?: string | null,"completion_date"?: string,"decision_note"?: string | null,"id"?: string,"issued_on"?: string | null,"level_id"?: string,"member_id"?: string,"organisation_id"?: string,"recommendation_note"?: string | null,"recommended_at"?: string,"recommended_by"?: string | null,"recommended_by_name"?: string | null,"replaces_id"?: string | null,"revocation_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"revoked_by_name"?: string | null,"snapshot"?: Json | null,"status"?: string,"updated_at"?: string,"updated_by"?: string | null,"verification_token"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certificates_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "training_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "certificates_replaces_id_fkey"
      columns: ["replaces_id"]
isOneToOne: false
      referencedRelation: "certificates"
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
                },"document_types": {
                  Row: {
                    "active": boolean,"applies_to": string,"code": string,"expiry_required": boolean,"name": string,"sensitive": boolean,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"applies_to": string,"code": string,"expiry_required"?: boolean,"name": string,"sensitive"?: boolean,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"applies_to"?: string,"code"?: string,"expiry_required"?: boolean,"name"?: string,"sensitive"?: boolean,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"document_versions": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"document_id": string,"expiry_date": string | null,"file_name": string,"id": string,"issue_date": string | null,"mime_type": string,"size_bytes": number,"status": string,"storage_path": string,"title": string,"uploaded_by": string | null,"version_no": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"document_id": string,"expiry_date"?: string | null,"file_name": string,"id"?: string,"issue_date"?: string | null,"mime_type": string,"size_bytes": number,"status"?: string,"storage_path": string,"title": string,"uploaded_by"?: string | null,"version_no"?: number | null
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"document_id"?: string,"expiry_date"?: string | null,"file_name"?: string,"id"?: string,"issue_date"?: string | null,"mime_type"?: string,"size_bytes"?: number,"status"?: string,"storage_path"?: string,"title"?: string,"uploaded_by"?: string | null,"version_no"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_versions_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "archive_reason": string | null,"archived_at": string | null,"archived_by": string | null,"created_at": string,"created_by": string | null,"current_version_id": string | null,"event_id": string | null,"expiry_alert_stage": string | null,"expiry_date": string | null,"id": string,"issue_date": string | null,"leader_user_id": string | null,"member_id": string | null,"organisation_id": string,"owner_type": string,"school_id": string | null,"sensitive": boolean,"status": string,"title": string,"type_code": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"event_id"?: string | null,"expiry_alert_stage"?: string | null,"expiry_date"?: string | null,"id"?: string,"issue_date"?: string | null,"leader_user_id"?: string | null,"member_id"?: string | null,"organisation_id": string,"owner_type": string,"school_id"?: string | null,"sensitive"?: boolean,"status"?: string,"title": string,"type_code": string,"updated_at"?: string
                  }
                  Update: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"event_id"?: string | null,"expiry_alert_stage"?: string | null,"expiry_date"?: string | null,"id"?: string,"issue_date"?: string | null,"leader_user_id"?: string | null,"member_id"?: string | null,"organisation_id"?: string,"owner_type"?: string,"school_id"?: string | null,"sensitive"?: boolean,"status"?: string,"title"?: string,"type_code"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_current_version_fk"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "document_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_type_code_fkey"
      columns: ["type_code"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    }
                  ]
                },"event_attendance": {
                  Row: {
                    "attendance_date": string,"corrected_at": string | null,"corrected_by": string | null,"correction_reason": string | null,"event_id": string,"id": string,"member_id": string,"roll_call_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attendance_date": string,"corrected_at"?: string | null,"corrected_by"?: string | null,"correction_reason"?: string | null,"event_id": string,"id"?: string,"member_id": string,"roll_call_id": string,"status": string
                  }
                  Update: {
                    "attendance_date"?: string,"corrected_at"?: string | null,"corrected_by"?: string | null,"correction_reason"?: string | null,"event_id"?: string,"id"?: string,"member_id"?: string,"roll_call_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_attendance_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_attendance_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_attendance_roll_call_id_fkey"
      columns: ["roll_call_id"]
isOneToOne: false
      referencedRelation: "event_roll_calls"
      referencedColumns: ["id"]
    }
                  ]
                },"event_registrations": {
                  Row: {
                    "event_id": string,"member_id": string,"registered_at": string,"registered_by": string | null,"status": string,"unit_id": string,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"member_id": string,"registered_at"?: string,"registered_by"?: string | null,"status"?: string,"unit_id": string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "event_id"?: string,"member_id"?: string,"registered_at"?: string,"registered_by"?: string | null,"status"?: string,"unit_id"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_registrations_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_registrations_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_registrations_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"event_roll_calls": {
                  Row: {
                    "accuracy_m": number | null,"blocked": boolean,"client_id": string | null,"device_time": string | null,"distance_m": number | null,"event_id": string,"geofence_result": string,"id": string,"latitude": number | null,"location_mocked": boolean | null,"longitude": number | null,"radius_m": number | null,"roll_date": string,"submitted_at": string,"submitted_by": string | null,"taken_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m"?: number | null,"blocked"?: boolean,"client_id"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"event_id": string,"geofence_result": string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"radius_m"?: number | null,"roll_date": string,"submitted_at"?: string,"submitted_by"?: string | null,"taken_at"?: string | null
                  }
                  Update: {
                    "accuracy_m"?: number | null,"blocked"?: boolean,"client_id"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"event_id"?: string,"geofence_result"?: string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"radius_m"?: number | null,"roll_date"?: string,"submitted_at"?: string,"submitted_by"?: string | null,"taken_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_roll_calls_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_schedule_items": {
                  Row: {
                    "day": string,"details": string | null,"ends_at": string | null,"event_id": string,"id": string,"starts_at": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"details"?: string | null,"ends_at"?: string | null,"event_id": string,"id"?: string,"starts_at"?: string | null,"title": string
                  }
                  Update: {
                    "day"?: string,"details"?: string | null,"ends_at"?: string | null,"event_id"?: string,"id"?: string,"starts_at"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_schedule_items_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_staff": {
                  Row: {
                    "added_at": string,"added_by": string | null,"duty": string | null,"event_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"added_by"?: string | null,"duty"?: string | null,"event_id": string,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"added_by"?: string | null,"duty"?: string | null,"event_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_staff_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"capacity": number | null,"created_at": string,"created_by": string | null,"decided_at": string | null,"decided_by": string | null,"decision_note": string | null,"description": string | null,"district_id": string | null,"emergency_contacts": string | null,"end_time": string | null,"ends_on": string,"event_code": string,"head_user_id": string | null,"id": string,"kind": string,"latitude": number | null,"level": string,"longitude": number | null,"open_to": string,"organisation_id": string,"radius_m": number,"registration_closes_on": string | null,"reminder_sent_at": string | null,"report_submitted_at": string | null,"report_submitted_by": string | null,"report_summary": string | null,"requirements": string | null,"school_id": string | null,"start_time": string | null,"starts_on": string,"status": string,"submitted_at": string | null,"title": string,"updated_at": string,"venue": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"capacity"?: number | null,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"description"?: string | null,"district_id"?: string | null,"emergency_contacts"?: string | null,"end_time"?: string | null,"ends_on": string,"event_code": string,"head_user_id"?: string | null,"id"?: string,"kind": string,"latitude"?: number | null,"level": string,"longitude"?: number | null,"open_to"?: string,"organisation_id": string,"radius_m"?: number,"registration_closes_on"?: string | null,"reminder_sent_at"?: string | null,"report_submitted_at"?: string | null,"report_submitted_by"?: string | null,"report_summary"?: string | null,"requirements"?: string | null,"school_id"?: string | null,"start_time"?: string | null,"starts_on": string,"status"?: string,"submitted_at"?: string | null,"title": string,"updated_at"?: string,"venue": string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"capacity"?: number | null,"created_at"?: string,"created_by"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decision_note"?: string | null,"description"?: string | null,"district_id"?: string | null,"emergency_contacts"?: string | null,"end_time"?: string | null,"ends_on"?: string,"event_code"?: string,"head_user_id"?: string | null,"id"?: string,"kind"?: string,"latitude"?: number | null,"level"?: string,"longitude"?: number | null,"open_to"?: string,"organisation_id"?: string,"radius_m"?: number,"registration_closes_on"?: string | null,"reminder_sent_at"?: string | null,"report_submitted_at"?: string | null,"report_submitted_by"?: string | null,"report_summary"?: string | null,"requirements"?: string | null,"school_id"?: string | null,"start_time"?: string | null,"starts_on"?: string,"status"?: string,"submitted_at"?: string | null,"title"?: string,"updated_at"?: string,"venue"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_paise": number,"bill_reference": string | null,"category": string,"created_at": string,"created_by": string | null,"created_by_name": string,"decided_at": string | null,"decided_by": string | null,"decided_by_name": string | null,"decision_note": string | null,"description": string,"expense_number": string,"id": string,"organisation_id": string,"paid_to": string,"reversal_reason": string | null,"reversed_at": string | null,"reversed_by_name": string | null,"spent_on": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"bill_reference"?: string | null,"category": string,"created_at"?: string,"created_by"?: string | null,"created_by_name": string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"description": string,"expense_number": string,"id"?: string,"organisation_id": string,"paid_to": string,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by_name"?: string | null,"spent_on": string,"status"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"bill_reference"?: string | null,"category"?: string,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"description"?: string,"expense_number"?: string,"id"?: string,"organisation_id"?: string,"paid_to"?: string,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by_name"?: string | null,"spent_on"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_rates": {
                  Row: {
                    "amount_paise": number,"fee_type": string,"organisation_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"fee_type": string,"organisation_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"fee_type"?: string,"organisation_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_rates_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_ledger": {
                  Row: {
                    "amount_paise": number,"created_at": string,"created_by": string | null,"created_by_name": string,"entry_date": string,"entry_type": string,"expense_id": string | null,"id": string,"organisation_id": string,"payment_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"created_at"?: string,"created_by"?: string | null,"created_by_name": string,"entry_date"?: string,"entry_type": string,"expense_id"?: string | null,"id"?: string,"organisation_id": string,"payment_id"?: string | null
                  }
                  Update: {
                    "amount_paise"?: number,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"entry_date"?: string,"entry_type"?: string,"expense_id"?: string | null,"id"?: string,"organisation_id"?: string,"payment_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_ledger_expense_id_fkey"
      columns: ["expense_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_ledger_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "finance_ledger_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "school_payments"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_payee": {
                  Row: {
                    "account_number": string | null,"address": string | null,"bank_name": string | null,"ifsc": string | null,"office_email": string | null,"office_phone": string | null,"organisation_id": string,"payee_name": string,"updated_at": string,"updated_by": string | null,"upi_id": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"address"?: string | null,"bank_name"?: string | null,"ifsc"?: string | null,"office_email"?: string | null,"office_phone"?: string | null,"organisation_id": string,"payee_name": string,"updated_at"?: string,"updated_by"?: string | null,"upi_id"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "account_number"?: string | null,"address"?: string | null,"bank_name"?: string | null,"ifsc"?: string | null,"office_email"?: string | null,"office_phone"?: string | null,"organisation_id"?: string,"payee_name"?: string,"updated_at"?: string,"updated_by"?: string | null,"upi_id"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_payee_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: true
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"leader_check_ins": {
                  Row: {
                    "accuracy_m": number | null,"blocked": boolean,"check_in_date": string,"checked_in_at": string,"device_info": string | null,"device_time": string | null,"distance_m": number | null,"district_id": string,"geofence_latitude": number | null,"geofence_longitude": number | null,"geofence_radius_m": number,"geofence_result": string,"id": string,"latitude": number | null,"location_mocked": boolean | null,"longitude": number | null,"organisation_id": string,"proven": boolean,"school_id": string,"unit_names": string,"user_id": string | null,"user_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accuracy_m"?: number | null,"blocked": boolean,"check_in_date": string,"checked_in_at"?: string,"device_info"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"district_id": string,"geofence_latitude"?: number | null,"geofence_longitude"?: number | null,"geofence_radius_m": number,"geofence_result": string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id": string,"proven"?: never,"school_id": string,"unit_names": string,"user_id"?: string | null,"user_name": string
                  }
                  Update: {
                    "accuracy_m"?: number | null,"blocked"?: boolean,"check_in_date"?: string,"checked_in_at"?: string,"device_info"?: string | null,"device_time"?: string | null,"distance_m"?: number | null,"district_id"?: string,"geofence_latitude"?: number | null,"geofence_longitude"?: number | null,"geofence_radius_m"?: number,"geofence_result"?: string,"id"?: string,"latitude"?: number | null,"location_mocked"?: boolean | null,"longitude"?: number | null,"organisation_id"?: string,"proven"?: never,"school_id"?: string,"unit_names"?: string,"user_id"?: string | null,"user_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leader_check_ins_school"
      columns: ["organisation_id","district_id","school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["organisation_id","district_id","id"]
    }
                  ]
                },"member_badges": {
                  Row: {
                    "assessed_on": string,"badge_id": string,"badge_number": string | null,"decision_note": string | null,"evidence_note": string | null,"examiner_name": string,"id": string,"issued_at": string | null,"issued_by": string | null,"issued_by_name": string | null,"issued_on": string | null,"member_id": string,"result": string,"status": string,"submitted_at": string | null,"submitted_by": string | null,"submitted_by_name": string | null,"updated_at": string,"updated_by": string | null,"verified_at": string | null,"verified_by": string | null,"verified_by_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "assessed_on": string,"badge_id": string,"badge_number"?: string | null,"decision_note"?: string | null,"evidence_note"?: string | null,"examiner_name": string,"id"?: string,"issued_at"?: string | null,"issued_by"?: string | null,"issued_by_name"?: string | null,"issued_on"?: string | null,"member_id": string,"result": string,"status": string,"submitted_at"?: string | null,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Update: {
                    "assessed_on"?: string,"badge_id"?: string,"badge_number"?: string | null,"decision_note"?: string | null,"evidence_note"?: string | null,"examiner_name"?: string,"id"?: string,"issued_at"?: string | null,"issued_by"?: string | null,"issued_by_name"?: string | null,"issued_on"?: string | null,"member_id"?: string,"result"?: string,"status"?: string,"submitted_at"?: string | null,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_badges_badge_id_fkey"
      columns: ["badge_id"]
isOneToOne: false
      referencedRelation: "badges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_badges_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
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
                },"member_requirement_progress": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"approved_by_name": string | null,"assessor_name": string | null,"completed_on": string | null,"decision_note": string | null,"id": string,"member_id": string,"notes": string | null,"requirement_id": string,"score": number | null,"status": string,"submitted_at": string | null,"submitted_by": string | null,"submitted_by_name": string | null,"updated_at": string,"updated_by": string | null,"verified_at": string | null,"verified_by": string | null,"verified_by_name": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"approved_by_name"?: string | null,"assessor_name"?: string | null,"completed_on"?: string | null,"decision_note"?: string | null,"id"?: string,"member_id": string,"notes"?: string | null,"requirement_id": string,"score"?: number | null,"status": string,"submitted_at"?: string | null,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"approved_by_name"?: string | null,"assessor_name"?: string | null,"completed_on"?: string | null,"decision_note"?: string | null,"id"?: string,"member_id"?: string,"notes"?: string | null,"requirement_id"?: string,"score"?: number | null,"status"?: string,"submitted_at"?: string | null,"submitted_by"?: string | null,"submitted_by_name"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"verified_by_name"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_requirement_progress_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_requirement_progress_requirement_id_fkey"
      columns: ["requirement_id"]
isOneToOne: false
      referencedRelation: "training_requirements"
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
                },"payment_receipts": {
                  Row: {
                    "hsga": NonNullable<Json>,"issued_at": string,"organisation_id": string,"payment_id": string,"receipt_number": string,"school": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "hsga": NonNullable<Json>,"issued_at": string,"organisation_id": string,"payment_id": string,"receipt_number": string,"school": NonNullable<Json>
                  }
                  Update: {
                    "hsga"?: NonNullable<Json>,"issued_at"?: string,"organisation_id"?: string,"payment_id"?: string,"receipt_number"?: string,"school"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_receipts_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_receipts_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "school_payments"
      referencedColumns: ["id"]
    }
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
                },"push_devices": {
                  Row: {
                    "created_at": string,"last_seen_at": string,"platform": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_seen_at"?: string,"platform": string,"token": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"last_seen_at"?: string,"platform"?: string,"token"?: string,"user_id"?: string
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
                },"school_bill_lines": {
                  Row: {
                    "amount_paise": number | null,"bill_id": string,"description": string | null,"fee_type": string,"id": string,"position": number,"quantity": number,"size": string | null,"unit_paise": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise"?: never,"bill_id": string,"description"?: string | null,"fee_type": string,"id"?: string,"position": number,"quantity": number,"size"?: string | null,"unit_paise"?: number | null
                  }
                  Update: {
                    "amount_paise"?: never,"bill_id"?: string,"description"?: string | null,"fee_type"?: string,"id"?: string,"position"?: number,"quantity"?: number,"size"?: string | null,"unit_paise"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_bill_lines_bill_id_fkey"
      columns: ["bill_id"]
isOneToOne: false
      referencedRelation: "school_bills"
      referencedColumns: ["id"]
    }
                  ]
                },"school_bills": {
                  Row: {
                    "bill_number": string | null,"cancel_reason": string | null,"cancelled_at": string | null,"cancelled_by_name": string | null,"completed_at": string | null,"created_at": string,"created_by": string | null,"created_by_name": string,"decided_at": string | null,"decided_by": string | null,"decided_by_name": string | null,"decision_note": string | null,"district_id": string,"id": string,"issued_at": string | null,"kind": string,"note": string | null,"organisation_id": string,"received_at": string | null,"received_by_name": string | null,"received_note": string | null,"school_id": string,"sent_at": string | null,"sent_by_name": string | null,"sent_note": string | null,"status": string,"total_paise": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bill_number"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by_name"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name": string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"district_id": string,"id"?: string,"issued_at"?: string | null,"kind": string,"note"?: string | null,"organisation_id": string,"received_at"?: string | null,"received_by_name"?: string | null,"received_note"?: string | null,"school_id": string,"sent_at"?: string | null,"sent_by_name"?: string | null,"sent_note"?: string | null,"status": string,"total_paise"?: number | null
                  }
                  Update: {
                    "bill_number"?: string | null,"cancel_reason"?: string | null,"cancelled_at"?: string | null,"cancelled_by_name"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"created_by_name"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"district_id"?: string,"id"?: string,"issued_at"?: string | null,"kind"?: string,"note"?: string | null,"organisation_id"?: string,"received_at"?: string | null,"received_by_name"?: string | null,"received_note"?: string | null,"school_id"?: string,"sent_at"?: string | null,"sent_by_name"?: string | null,"sent_note"?: string | null,"status"?: string,"total_paise"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_bills_district_id_fkey"
      columns: ["district_id"]
isOneToOne: false
      referencedRelation: "districts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_bills_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_bills_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"school_payments": {
                  Row: {
                    "amount_paise": number,"bill_id": string,"cheque_bank": string | null,"cheque_number": string | null,"collector_name": string | null,"decided_at": string | null,"decided_by": string | null,"decided_by_name": string | null,"decision_note": string | null,"declared_at": string,"declared_by": string | null,"declared_by_name": string,"handover_at": string | null,"id": string,"method": string,"paid_on": string | null,"payee": Json | null,"receiver_account": string | null,"receiver_ifsc": string | null,"receiver_matches": boolean | null,"receiver_name": string | null,"reference_number": string | null,"reversal_reason": string | null,"reversed_at": string | null,"reversed_by_name": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paise": number,"bill_id": string,"cheque_bank"?: string | null,"cheque_number"?: string | null,"collector_name"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"declared_at"?: string,"declared_by"?: string | null,"declared_by_name": string,"handover_at"?: string | null,"id"?: string,"method": string,"paid_on"?: string | null,"payee"?: Json | null,"receiver_account"?: string | null,"receiver_ifsc"?: string | null,"receiver_matches"?: boolean | null,"receiver_name"?: string | null,"reference_number"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by_name"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount_paise"?: number,"bill_id"?: string,"cheque_bank"?: string | null,"cheque_number"?: string | null,"collector_name"?: string | null,"decided_at"?: string | null,"decided_by"?: string | null,"decided_by_name"?: string | null,"decision_note"?: string | null,"declared_at"?: string,"declared_by"?: string | null,"declared_by_name"?: string,"handover_at"?: string | null,"id"?: string,"method"?: string,"paid_on"?: string | null,"payee"?: Json | null,"receiver_account"?: string | null,"receiver_ifsc"?: string | null,"receiver_matches"?: boolean | null,"receiver_name"?: string | null,"reference_number"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by_name"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_payments_bill_id_fkey"
      columns: ["bill_id"]
isOneToOne: false
      referencedRelation: "school_bills"
      referencedColumns: ["id"]
    }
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
                },"session_settings": {
                  Row: {
                    "mobile_idle_minutes": number,"organisation_id": string,"updated_at": string,"updated_by": string | null,"web_idle_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "mobile_idle_minutes"?: number,"organisation_id": string,"updated_at"?: string,"updated_by"?: string | null,"web_idle_minutes"?: number
                  }
                  Update: {
                    "mobile_idle_minutes"?: number,"organisation_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"web_idle_minutes"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_settings_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: true
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"training_levels": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"description": string | null,"duration_months": number | null,"id": string,"name": string,"organisation_id": string,"sequence": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"description"?: string | null,"duration_months"?: number | null,"id"?: string,"name": string,"organisation_id": string,"sequence": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"description"?: string | null,"duration_months"?: number | null,"id"?: string,"name"?: string,"organisation_id"?: string,"sequence"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_levels_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"training_requirements": {
                  Row: {
                    "active": boolean,"category": string,"created_at": string,"description": string | null,"id": string,"level_id": string,"mandatory": boolean,"organisation_id": string,"requires_approval": boolean,"sequence": number,"title": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": string,"created_at"?: string,"description"?: string | null,"id"?: string,"level_id": string,"mandatory"?: boolean,"organisation_id": string,"requires_approval"?: boolean,"sequence"?: number,"title": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"level_id"?: string,"mandatory"?: boolean,"organisation_id"?: string,"requires_approval"?: boolean,"sequence"?: number,"title"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "training_requirements_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "training_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "training_requirements_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"two_step_required_roles": {
                  Row: {
                    "created_at": string,"created_by": string | null,"organisation_id": string,"role_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"organisation_id": string,"role_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"organisation_id"?: string,"role_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "two_step_required_roles_organisation_id_fkey"
      columns: ["organisation_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "two_step_required_roles_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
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
            "add_expense":
{ Args: { "p_expense": Json,"p_organisation_id": string }; Returns: string
                           },
"approve_school":
{ Args: { "p_school_id": string }; Returns: string
                           },
"archive_document":
{ Args: { "p_document_id": string,"p_reason": string }; Returns: undefined
                           },
"assign_role":
{ Args: { "p_district_id"?: string,"p_organisation_id": string,"p_role_code": string,"p_school_id"?: string,"p_unit_id"?: string,"p_user_id": string }; Returns: string
                           },
"audit_filter_options":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"authorise_document_download":
{ Args: { "p_document_id": string,"p_version_id"?: string }; Returns: {
              "file_name": string,"storage_path": string
            }[]
                           },
"begin_document_upload":
{ Args: { "p_document_id": string,"p_expiry_date": string,"p_file_name": string,"p_issue_date": string,"p_mime_type": string,"p_owner_id": string,"p_owner_type": string,"p_sensitive": boolean,"p_size_bytes": number,"p_title": string,"p_type_code": string }; Returns: {
              "document_id": string,"version_id": string
            }[]
                           },
"bill_schools":
{ Args: { "p_lines": Json,"p_note": string,"p_school_ids": (string)[] }; Returns: number
                           },
"can_manage_users":
{ Args: { "p_organisation_id": string }; Returns: boolean
                           },
"can_reset_two_step":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"cancel_event":
{ Args: { "p_event_id": string,"p_reason": string }; Returns: undefined
                           },
"cancel_school_bill":
{ Args: { "p_bill_id": string,"p_reason": string }; Returns: undefined
                           },
"certificate_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "completion_date": string,"full_name": string,"id": string,"level_name": string,"member_code": string,"member_id": string,"recommendation_note": string,"recommended_at": string,"recommended_by_name": string,"requires_approval": boolean,"step": string,"unit_id": string,"verified_by_name": string
            }[]
                           },
"check_in":
{ Args: { "p_location": Json,"p_school_id": string }; Returns: Json
                           },
"check_in_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"complete_password_change":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"correct_event_attendance":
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
"dashboard_metrics":
{ Args: { "p_unit_id"?: string }; Returns: {
              "badges_waiting": number,"documents_expired": number,"documents_expiring": number,"guides": number,"leader_days_to_check_this_month": number,"leaders": number,"leaders_at_school_today": number,"leaders_without_check_in_7_days": number,"members_active": number,"scouts": number,"training_rework": number,"training_waiting": number
            }[]
                           },
"decide_badge":
{ Args: { "p_decision": string,"p_member_badge_id": string,"p_note"?: string }; Returns: string
                           },
"decide_certificate":
{ Args: { "p_certificate_id": string,"p_decision": string,"p_note"?: string }; Returns: string
                           },
"decide_event":
{ Args: { "p_approve": boolean,"p_event_id": string,"p_note": string }; Returns: undefined
                           },
"decide_expense":
{ Args: { "p_approve": boolean,"p_expense_id": string,"p_note": string }; Returns: undefined
                           },
"decide_school_payment":
{ Args: { "p_note": string,"p_payment_id": string,"p_received": boolean }; Returns: undefined
                           },
"decide_training_progress":
{ Args: { "p_decision": string,"p_note"?: string,"p_progress_id": string }; Returns: string
                           },
"decide_uniform_request":
{ Args: { "p_approve": boolean,"p_bill_id": string,"p_note": string,"p_prices": Json }; Returns: undefined
                           },
"delete_event_schedule_item":
{ Args: { "p_item_id": string }; Returns: undefined
                           },
"document_leader_options":
{ Args: Record<PropertyKey, never>; Returns: {
              "display_name": string,"roles": string,"user_id": string
            }[]
                           },
"document_upload_path":
{ Args: { "p_version_id": string }; Returns: string
                           },
"enter_school_payment":
{ Args: { "p_bill_id": string,"p_payment": Json }; Returns: string
                           },
"event_attendance_sheet":
{ Args: { "p_date": string,"p_event_id": string }; Returns: {
              "full_name": string,"member_code": string,"member_id": string,"record_id": string,"school_name": string,"status": string,"unit_name": string
            }[]
                           },
"event_detail":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"event_participants":
{ Args: { "p_event_id": string }; Returns: {
              "days_present": number,"district_name": string,"full_name": string,"member_code": string,"member_id": string,"registered_at": string,"school_name": string,"unit_name": string
            }[]
                           },
"event_registration_candidates":
{ Args: { "p_event_id": string }; Returns: {
              "full_name": string,"member_code": string,"member_id": string,"registered": boolean,"school_name": string,"unit_id": string,"unit_name": string
            }[]
                           },
"event_staff_options":
{ Args: { "p_district_id": string,"p_organisation_id": string,"p_school_id": string }; Returns: {
              "display_name": string,"role_name": string,"user_id": string
            }[]
                           },
"export_audit_events":
{ Args: { "p_actor_user_id"?: string,"p_entity_id"?: string,"p_from"?: string,"p_module"?: string,"p_to"?: string }; Returns: Json[]
                           },
"finance_overview":
{ Args: { "p_from": string,"p_organisation_id": string,"p_to": string }; Returns: Json
                           },
"finance_setup":
{ Args: { "p_organisation_id": string }; Returns: Json
                           },
"finish_document_upload":
{ Args: { "p_version_id": string }; Returns: string
                           },
"get_member_contacts":
{ Args: { "p_member_id": string }; Returns: Json
                           },
"get_security_settings":
{ Args: { "p_organisation_id": string }; Returns: Json
                           },
"global_search":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "id": string,"kind": string,"subtitle": string,"target_id": string,"title": string
            }[]
                           },
"leader_attendance":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "days_at_school": number,"days_to_check": number,"expected": boolean,"full_name": string,"last_check_in_at": string,"school_names": string,"unit_names": string,"user_id": string
            }[]
                           },
"link_member_account":
{ Args: { "p_actor_user_id": string,"p_member_id": string,"p_user_id": string }; Returns: undefined
                           },
"list_document_versions":
{ Args: { "p_document_id": string }; Returns: {
              "expiry_date": string,"file_name": string,"id": string,"is_current": boolean,"issue_date": string,"mime_type": string,"size_bytes": number,"title": string,"uploaded_at": string,"uploaded_by_name": string,"version_no": number
            }[]
                           },
"list_documents":
{ Args: { "p_owner_id"?: string,"p_owner_type"?: string,"p_view"?: string }; Returns: {
              "archive_reason": string,"can_manage": boolean,"can_open": boolean,"expiry_date": string,"file_name": string,"id": string,"issue_date": string,"mime_type": string,"owner_detail": string,"owner_id": string,"owner_name": string,"owner_type": string,"sensitive": boolean,"size_bytes": number,"status": string,"title": string,"type_code": string,"type_name": string,"uploaded_at": string,"uploaded_by_name": string,"version_no": number
            }[]
                           },
"list_events":
{ Args: { "p_when"?: string }; Returns: {
              "capacity": number,"district_name": string,"ends_on": string,"event_code": string,"id": string,"kind": string,"level": string,"my_unit_registered": number,"needs_my_approval": boolean,"open_to": string,"registered": number,"registration_open": boolean,"school_name": string,"starts_on": string,"status": string,"title": string,"venue": string
            }[]
                           },
"list_expenses":
{ Args: { "p_organisation_id": string }; Returns: {
              "amount_paise": number,"bill_reference": string,"category": string,"created_at": string,"created_by_name": string,"decided_at": string,"decided_by_name": string,"decision_note": string,"description": string,"expense_number": string,"id": string,"mine": boolean,"paid_to": string,"reversal_reason": string,"spent_on": string,"status": string
            }[]
                           },
"list_organisation_users":
{ Args: { "p_organisation_id": string }; Returns: {
              "assigned_at": string,"assignment_id": string,"display_name": string,"district_name": string,"email": string,"is_active": boolean,"role_code": string,"role_name": string,"school_name": string,"unit_name": string,"user_id": string
            }[]
                           },
"list_school_bills":
{ Args: Record<PropertyKey, never>; Returns: {
              "bill_number": string,"collector_name": string,"completed_at": string,"created_at": string,"declared_at": string,"district_name": string,"handover_at": string,"id": string,"issued_at": string,"kind": string,"payment_method": string,"received_at": string,"receiver_matches": boolean,"school_id": string,"school_name": string,"sent_at": string,"status": string,"summary": string,"total_paise": number
            }[]
                           },
"list_two_step_status":
{ Args: { "p_organisation_id": string }; Returns: {
              "required": boolean,"set_up": boolean,"user_id": string
            }[]
                           },
"log_report_export":
{ Args: { "p_filters": Json,"p_report": string,"p_rows": number }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (string)[] }; Returns: number
                           },
"mark_uniforms":
{ Args: { "p_bill_id": string,"p_note": string,"p_step": string }; Returns: undefined
                           },
"member_history":
{ Args: { "p_member_id": string }; Returns: {
              "detail": string,"kind": string,"occurred_on": string,"title": string
            }[]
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
"my_sign_in_requirements":
{ Args: Record<PropertyKey, never>; Returns: {
              "code_entered": boolean,"mobile_idle_minutes": number,"two_step_required": boolean,"two_step_set_up": boolean,"web_idle_minutes": number
            }[]
                           },
"prepare_member_password_reset":
{ Args: { "p_actor_user_id": string,"p_member_id": string }; Returns: string
                           },
"recommend_certificate":
{ Args: { "p_level_id": string,"p_member_id": string,"p_note"?: string }; Returns: string
                           },
"record_badge_assessment":
{ Args: { "p_badge_id": string,"p_details": Json,"p_member_id": string }; Returns: string
                           },
"record_failed_sign_in":
{ Args: { "p_app": string,"p_identifier": string }; Returns: undefined
                           },
"record_failed_two_step":
{ Args: { "p_app": string }; Returns: undefined
                           },
"record_sign_in":
{ Args: { "p_app": string }; Returns: undefined
                           },
"record_sign_out":
{ Args: { "p_app": string }; Returns: undefined
                           },
"record_training_progress":
{ Args: { "p_details": Json,"p_member_id": string,"p_requirement_id": string }; Returns: string
                           },
"record_two_step_reset":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"record_two_step_set_up":
{ Args: { "p_app": string }; Returns: undefined
                           },
"register_event_members":
{ Args: { "p_event_id": string,"p_member_ids": (string)[] }; Returns: number
                           },
"register_push_device":
{ Args: { "p_platform": string,"p_token": string }; Returns: undefined
                           },
"reissue_certificate":
{ Args: { "p_certificate_id": string,"p_reason": string }; Returns: string
                           },
"report_badge_register":
{ Args: Record<PropertyKey, never>; Returns: {
              "badge_name": string,"badge_number": string,"district_name": string,"examiner_name": string,"full_name": string,"issued_on": string,"member_badge_id": string,"member_code": string,"member_id": string,"school_name": string,"unit_name": string
            }[]
                           },
"report_member_register":
{ Args: Record<PropertyKey, never>; Returns: {
              "badges_issued": number,"certificates_issued": number,"class_name": string,"district_id": string,"district_name": string,"full_name": string,"gender": string,"highest_level": string,"joined_on": string,"levels_completed": number,"member_code": string,"member_id": string,"school_id": string,"school_name": string,"section": string,"status": string,"unit_id": string,"unit_name": string,"valid_until": string,"wing": string
            }[]
                           },
"report_summary":
{ Args: { "p_group": string }; Returns: {
              "badges_issued": number,"certificates_issued": number,"district_name": string,"group_id": string,"group_name": string,"guides": number,"members_active": number,"members_with_level": number,"school_name": string,"schools_approved": number,"schools_pending": number,"scouts": number,"units": number
            }[]
                           },
"request_uniforms":
{ Args: { "p_items": Json,"p_note": string,"p_school_id": string }; Returns: string
                           },
"revoke_certificate":
{ Args: { "p_certificate_id": string,"p_reason": string }; Returns: undefined
                           },
"revoke_role":
{ Args: { "p_assignment_id": string }; Returns: undefined
                           },
"save_badge":
{ Args: { "p_details": Json,"p_id": string,"p_organisation_id": string }; Returns: string
                           },
"save_certificate_template":
{ Args: { "p_details": Json,"p_id": string }; Returns: undefined
                           },
"save_event":
{ Args: { "p_details": Json,"p_event_id": string }; Returns: string
                           },
"save_event_schedule_item":
{ Args: { "p_day": string,"p_details": string,"p_ends_at": string,"p_event_id": string,"p_item_id": string,"p_starts_at": string,"p_title": string }; Returns: string
                           },
"save_training_level":
{ Args: { "p_details": Json,"p_id": string,"p_organisation_id": string }; Returns: string
                           },
"save_training_requirement":
{ Args: { "p_details": Json,"p_id": string,"p_level_id": string }; Returns: string
                           },
"school_bill_detail":
{ Args: { "p_bill_id": string }; Returns: Json
                           },
"search_audit_events":
{ Args: { "p_actor_user_id"?: string,"p_before_at"?: string,"p_before_id"?: string,"p_entity_id"?: string,"p_from"?: string,"p_limit"?: number,"p_module"?: string,"p_to"?: string }; Returns: {
              "action": string,"actor_name": string,"actor_roles": string,"actor_user_id": string,"details": Json,"entity_id": string,"entity_label": string,"entity_type": string,"id": string,"occurred_at": string
            }[]
                           },
"set_event_staff":
{ Args: { "p_duty": string,"p_event_id": string,"p_remove"?: boolean,"p_user_id": string }; Returns: undefined
                           },
"set_fee_rates":
{ Args: { "p_organisation_id": string,"p_rates": Json }; Returns: undefined
                           },
"set_finance_payee":
{ Args: { "p_organisation_id": string,"p_payee": Json }; Returns: undefined
                           },
"set_session_timeouts":
{ Args: { "p_mobile_idle_minutes": number,"p_organisation_id": string,"p_web_idle_minutes": number }; Returns: undefined
                           },
"set_two_step_required":
{ Args: { "p_organisation_id": string,"p_required": boolean,"p_role_code": string }; Returns: undefined
                           },
"submit_event":
{ Args: { "p_event_id": string }; Returns: undefined
                           },
"submit_event_attendance":
{ Args: { "p_date": string,"p_event_id": string,"p_location": Json,"p_records": Json }; Returns: Json
                           },
"submit_event_report":
{ Args: { "p_event_id": string,"p_summary": string }; Returns: undefined
                           },
"sync_event_roll":
{ Args: { "p_client_id": string,"p_date": string,"p_event_id": string,"p_location": Json,"p_records": Json,"p_taken_at": string }; Returns: Json
                           },
"training_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "assessor_name": string,"category": string,"done_on": string,"full_name": string,"id": string,"item_name": string,"kind": string,"level_name": string,"member_code": string,"member_id": string,"notes": string,"requires_approval": boolean,"score": number,"step": string,"submitted_at": string,"submitted_by_name": string,"unit_id": string,"verified_by_name": string
            }[]
                           },
"undo_expense":
{ Args: { "p_expense_id": string,"p_reason": string }; Returns: undefined
                           },
"undo_school_payment":
{ Args: { "p_payment_id": string,"p_reason": string }; Returns: undefined
                           },
"unregister_push_device":
{ Args: { "p_token": string }; Returns: undefined
                           },
"update_attendance_settings":
{ Args: { "p_default_radius_m": number,"p_geofence_mode": string,"p_organisation_id": string }; Returns: undefined
                           },
"update_district":
{ Args: { "p_code": string,"p_district_id": string,"p_name": string }; Returns: undefined
                           },
"update_document_details":
{ Args: { "p_document_id": string,"p_expiry_date": string,"p_issue_date": string,"p_sensitive": boolean,"p_title": string }; Returns: undefined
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
                           },
"verify_certificate":
{ Args: { "p_token": string }; Returns: {
              "certificate_number": string,"issued_on": string,"level_name": string,"member_name": string,"organisation_name": string,"replaced": boolean,"revoked_on": string,"status": string,"title": string
            }[]
                           },
"withdraw_event_member":
{ Args: { "p_event_id": string,"p_member_id": string }; Returns: undefined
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
