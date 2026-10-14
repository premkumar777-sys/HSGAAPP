import {
  AssessmentDecisionPayload,
  AssessmentDecisionResult,
  AssessmentQueueMetrics,
  BadgeAssessmentDetail,
  BadgeAssessmentItem,
  BadgeAssessmentStatus,
} from './types';

export interface IAssessmentService {
  getAssessments(filter?: {
    searchQuery?: string;
    status?: BadgeAssessmentStatus | 'all';
  }): Promise<BadgeAssessmentItem[]>;
  getAssessmentById(id: string): Promise<BadgeAssessmentDetail | undefined>;
  recordDecision(payload: AssessmentDecisionPayload): Promise<AssessmentDecisionResult>;
  getQueueMetrics(): Promise<AssessmentQueueMetrics>;
}

class MockAssessmentService implements IAssessmentService {
  private assessments: BadgeAssessmentDetail[] = [
    {
      id: 'asmt_01',
      studentId: 'std_002',
      studentName: 'Vikram Reddy',
      memberId: 'HSGA-TG-SC-2025-0102',
      patrolName: 'Patrol Cheetah',
      rankDisplay: 'Tritiya Sopan Candidate',
      section: 'Scout',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      badgeName: 'First Aid (Proficiency Badge)',
      badgeCategory: 'Public Service',
      status: 'pending',
      statusDisplay: 'Awaiting Testing Board',
      submittedDate: '10 Oct 2026',
      targetSyllabusStage: 'Tritiya Sopan Board Group Requirement',
      requirements: [
        {
          id: 'req_fa_1',
          code: 'FA-01',
          title: 'CPR & Primary Life Support',
          description: 'Demonstration of cardiopulmonary resuscitation on training mannequin and recovery position.',
          verified: false,
        },
        {
          id: 'req_fa_2',
          code: 'FA-02',
          title: 'Triangular Bandages & Slings',
          description: 'Correct application of broad bandage for fractured clavicle and St. John triangular arm sling.',
          verified: false,
        },
        {
          id: 'req_fa_3',
          code: 'FA-03',
          title: 'Treatment of Shock & Deep Burns',
          description: 'Protocol for managing chemical burns, electric shock hazards, and hemorrhagic shock symptoms.',
          verified: false,
        },
        {
          id: 'req_fa_4',
          code: 'FA-04',
          title: 'Improvised Stretcher & Casualty Evacuation',
          description: 'Constructing two-person blanket and pole stretcher and transporting casualty over 50 metres.',
          verified: false,
        },
      ],
      evidenceList: [
        {
          id: 'evi_01_1',
          title: 'Patrol First Aid Log Book',
          type: 'log_book_photo',
          typeDisplay: 'Troop Log Record',
          fileDescription: 'Record of 12 practical demonstrations verified by Troop Leader during troop parades.',
          uploadedDate: '10 Oct 2026',
          isMockPlaceholder: true,
        },
        {
          id: 'evi_01_2',
          title: 'District First Aid Course Attendance Slip',
          type: 'certificate_scan',
          typeDisplay: 'Course Certificate',
          fileDescription: '8-hour intensive first aid workshop completion slip at Scout Bhavan, Domalguda.',
          uploadedDate: '10 Oct 2026',
          isMockPlaceholder: true,
        },
      ],
      history: [
        {
          id: 'hist_01_1',
          action: 'Assessment Application Submitted',
          actor: 'Rajesh Varma',
          role: 'Scout Master (HWB)',
          timestamp: '10 Oct 2026, 09:30 AM',
          notes: 'Candidate has completed all unit requirements and holds 100% parade attendance.',
        },
        {
          id: 'hist_01_2',
          action: 'Scheduled for Testing Board Review',
          actor: 'District Training Desk',
          role: 'HQ Secretariat',
          timestamp: '10 Oct 2026, 11:15 AM',
          notes: 'Assigned to October Testing Board Queue.',
        },
      ],
    },
    {
      id: 'asmt_02',
      studentId: 'std_001',
      studentName: 'Aarav Sharma',
      memberId: 'HSGA-TG-SC-2025-0101',
      patrolName: 'Patrol Cheetah',
      rankDisplay: 'Dwitiya Sopan Candidate',
      section: 'Scout',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      badgeName: 'Pioneering & Bridge Building',
      badgeCategory: 'Scoutcraft',
      status: 'in_review',
      statusDisplay: 'Practical Verification In Review',
      submittedDate: '08 Oct 2026',
      assignedAssessorName: 'Dr. M. S. Rao',
      assignedAssessorRole: 'District Testing Commissioner',
      targetSyllabusStage: 'Dwitiya Sopan Outdoor Skill',
      requirements: [
        {
          id: 'req_pio_1',
          code: 'PIO-01',
          title: 'Square, Shear & Diagonal Lashings',
          description: 'Tie three standard lashings on wooden spars under 8 minutes without slippage under load.',
          verified: true,
          verifiedBy: 'Dr. M. S. Rao',
          verifiedDate: '09 Oct 2026',
        },
        {
          id: 'req_pio_2',
          code: 'PIO-02',
          title: 'Monkey Bridge / Single-Lock Trestle',
          description: 'Construct a scale pioneering bridge capable of supporting 60kg load across an improvised ditch.',
          verified: false,
        },
        {
          id: 'req_pio_3',
          code: 'PIO-03',
          title: 'Anchorage & Guy Line System',
          description: 'Drive picket anchors (3-2-1 picketing system) and secure guy lines using taut-line hitch.',
          verified: true,
          verifiedBy: 'Dr. M. S. Rao',
          verifiedDate: '09 Oct 2026',
        },
        {
          id: 'req_pio_4',
          code: 'PIO-04',
          title: 'Pioneering Tool Safety & Maintenance',
          description: 'Demonstrate safe handling of bow saw, mallet, and oiling hemp ropes against moisture.',
          verified: false,
        },
      ],
      evidenceList: [
        {
          id: 'evi_02_1',
          title: 'Camp Pioneering Model Photo',
          type: 'field_demonstration',
          typeDisplay: 'Field Photo Placeholder',
          fileDescription: 'Scale bridge built during Amberpet unit camp with patrol members.',
          uploadedDate: '08 Oct 2026',
          isMockPlaceholder: true,
        },
        {
          id: 'evi_02_2',
          title: 'Pioneering Rigging Plan Diagram',
          type: 'log_book_photo',
          typeDisplay: 'Technical Drawing',
          fileDescription: 'Hand-drawn structural diagram with rope diameter and spar specifications.',
          uploadedDate: '08 Oct 2026',
          isMockPlaceholder: true,
        },
      ],
      history: [
        {
          id: 'hist_02_1',
          action: 'Assessment Application Submitted',
          actor: 'Rajesh Varma',
          role: 'Scout Master (HWB)',
          timestamp: '08 Oct 2026, 14:00 PM',
        },
        {
          id: 'hist_02_2',
          action: 'Assessor Assigned & Verification Started',
          actor: 'Dr. M. S. Rao',
          role: 'District Testing Commissioner',
          timestamp: '09 Oct 2026, 10:30 AM',
          notes: 'Preliminary knots and anchorages inspected during unit parade visit.',
        },
      ],
      assessorComments: 'Knots and picket anchorages are clean. Candidate needs to complete bridge assembly before full award.',
    },
    {
      id: 'asmt_03',
      studentId: 'std_004',
      studentName: 'Mohammed Zeeshan',
      memberId: 'HSGA-TG-SC-2025-0103',
      patrolName: 'Patrol Tiger',
      rankDisplay: 'Dwitiya Sopan Candidate',
      section: 'Scout',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      badgeName: 'Ecologist & Tree Planter',
      badgeCategory: 'Conservation & Nature',
      status: 'needs_evidence',
      statusDisplay: 'Additional Evidence Requested',
      submittedDate: '07 Oct 2026',
      assignedAssessorName: 'Rajesh Varma',
      assignedAssessorRole: 'Scout Master (Assessor-in-Charge)',
      targetSyllabusStage: 'Community Service Elective',
      requirements: [
        {
          id: 'req_eco_1',
          code: 'ECO-01',
          title: 'Identification of 10 Native Trees',
          description: 'Identify 10 indigenous trees of Telangana with scientific name and medicinal/shade utility.',
          verified: true,
          verifiedBy: 'Rajesh Varma',
          verifiedDate: '07 Oct 2026',
        },
        {
          id: 'req_eco_2',
          code: 'ECO-02',
          title: 'Plantation of 5 Tree Saplings',
          description: 'Plant and nurture 5 saplings in school campus or neighbourhood park.',
          verified: false,
        },
        {
          id: 'req_eco_3',
          code: 'ECO-03',
          title: '30-Day Plant Survival & Watering Diary',
          description: 'Maintain daily diary recording plant health, watering schedule, and pest prevention.',
          verified: false,
        },
      ],
      evidenceList: [
        {
          id: 'evi_03_1',
          title: 'Nursery Sapling Procurement Slip',
          type: 'certificate_scan',
          typeDisplay: 'Receipt Slip',
          fileDescription: 'Amberpet Forest Range Nursery receipt for 5 Neem saplings.',
          uploadedDate: '07 Oct 2026',
          isMockPlaceholder: true,
        },
      ],
      history: [
        {
          id: 'hist_03_1',
          action: 'Assessment Application Submitted',
          actor: 'Mohammed Zeeshan',
          role: 'Patrol Leader, Patrol Tiger',
          timestamp: '07 Oct 2026, 16:20 PM',
        },
        {
          id: 'hist_03_2',
          action: 'Evidence Clarification Issued',
          actor: 'Rajesh Varma',
          role: 'Unit Leader Assessor',
          timestamp: '08 Oct 2026, 17:00 PM',
          notes: 'Sapling receipts provided, but site photos and 30-day watering log diary are missing.',
        },
      ],
      evidenceRequestExplanation:
        'Please submit geo-tagged photographic evidence of the plantation site and the completed 30-day plant survival log countersigned by the school headmaster.',
    },
    {
      id: 'asmt_04',
      studentId: 'std_005',
      studentName: 'Ananya Rao',
      memberId: 'HSGA-TG-GD-2025-0202',
      patrolName: 'Patrol Falcon',
      rankDisplay: 'Tritiya Sopan Candidate',
      section: 'Guide',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      badgeName: 'Camp Cook',
      badgeCategory: 'Craft & Woodcraft',
      status: 'approved',
      statusDisplay: 'Approved & Certified',
      submittedDate: '05 Oct 2026',
      assignedAssessorName: 'K. V. Rao',
      assignedAssessorRole: 'District Assessor',
      targetSyllabusStage: 'Proficiency Badge Group A',
      requirements: [
        {
          id: 'req_ck_1',
          code: 'CK-01',
          title: 'Outdoor Campfire Meal Preparation',
          description: 'Prepare a 2-course meal for patrol of four using open campfire and simple mess tins.',
          verified: true,
          verifiedBy: 'K. V. Rao',
          verifiedDate: '06 Oct 2026',
        },
        {
          id: 'req_ck_2',
          code: 'CK-02',
          title: 'Camp Kitchen Pit Construction',
          description: 'Dig and maintain dry and wet refuse disposal pits in accordance with camp hygiene rules.',
          verified: true,
          verifiedBy: 'K. V. Rao',
          verifiedDate: '06 Oct 2026',
        },
        {
          id: 'req_ck_3',
          code: 'CK-03',
          title: 'Food Rationing & Storage',
          description: 'Plan balanced 3-day menu for patrol with budget calculation and fly-proof storage.',
          verified: true,
          verifiedBy: 'K. V. Rao',
          verifiedDate: '06 Oct 2026',
        },
      ],
      evidenceList: [
        {
          id: 'evi_04_1',
          title: 'Monsoon Camp Cooking Log Sheet',
          type: 'field_demonstration',
          typeDisplay: 'Evaluator Sheet',
          fileDescription: 'Signed scoring rubric from Keesaragutta Forest Camp.',
          uploadedDate: '05 Oct 2026',
          isMockPlaceholder: true,
        },
      ],
      history: [
        {
          id: 'hist_04_1',
          action: 'Assessment Application Submitted',
          actor: 'Sujatha Devi',
          role: 'Guide Captain',
          timestamp: '05 Oct 2026, 11:00 AM',
        },
        {
          id: 'hist_04_2',
          action: 'Board Examination Completed',
          actor: 'K. V. Rao',
          role: 'District Assessor',
          timestamp: '06 Oct 2026, 15:30 PM',
          notes: 'Candidate excelled in fireless hay-box cooking demonstration.',
        },
        {
          id: 'hist_04_3',
          action: 'Proficiency Badge Award Certified',
          actor: 'District Testing Board',
          role: 'Testing Board Convener',
          timestamp: '07 Oct 2026, 10:00 AM',
          notes: 'Certificate generated and added to student service record.',
        },
      ],
      assessorComments: 'Outstanding outdoor culinary skill and clean camp hygiene protocol.',
    },
    {
      id: 'asmt_05',
      studentId: 'std_006',
      studentName: 'Karthik Varma',
      memberId: 'HSGA-TG-SC-2025-0104',
      patrolName: 'Patrol Cheetah',
      rankDisplay: 'Pratham Sopan Candidate',
      section: 'Scout',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      badgeName: 'Signaller (Semaphore)',
      badgeCategory: 'Scoutcraft',
      status: 'rejected',
      statusDisplay: 'Assessment Rejected',
      submittedDate: '03 Oct 2026',
      assignedAssessorName: 'K. V. Rao',
      assignedAssessorRole: 'District Assessor',
      targetSyllabusStage: 'Communication Elective',
      requirements: [
        {
          id: 'req_sig_1',
          code: 'SIG-01',
          title: 'Semaphore Flag Alphabet (Send)',
          description: 'Transmit 30 letters per minute accurately over 100 metres distance.',
          verified: false,
        },
        {
          id: 'req_sig_2',
          code: 'SIG-02',
          title: 'Semaphore Flag Alphabet (Receive)',
          description: 'Receive and decode 30 letters per minute with less than 2 errors.',
          verified: false,
        },
        {
          id: 'req_sig_3',
          code: 'SIG-03',
          title: 'Morse Whistle Emergency Signals',
          description: 'Demonstrate SOS and scout recall whistles correctly.',
          verified: true,
          verifiedBy: 'K. V. Rao',
          verifiedDate: '04 Oct 2026',
        },
      ],
      evidenceList: [
        {
          id: 'evi_05_1',
          title: 'Signal Speed Timing Log',
          type: 'practical_checklist',
          typeDisplay: 'Timing Test Record',
          fileDescription: 'Evaluation trial conducted at Amberpet Parade Ground.',
          uploadedDate: '03 Oct 2026',
          isMockPlaceholder: true,
        },
      ],
      history: [
        {
          id: 'hist_05_1',
          action: 'Assessment Application Submitted',
          actor: 'Rajesh Varma',
          role: 'Scout Master (HWB)',
          timestamp: '03 Oct 2026, 12:00 PM',
        },
        {
          id: 'hist_05_2',
          action: 'Testing Board Decision Recorded',
          actor: 'K. V. Rao',
          role: 'District Assessor',
          timestamp: '04 Oct 2026, 16:45 PM',
          notes: 'Candidate failed speed transmission benchmark.',
        },
      ],
      rejectionReason:
        'Candidate attained 18 letters per minute during field transmission test, which falls below the mandatory 30 letters per minute proficiency threshold. Candidate is advised to retest after 30 days.',
    },
  ];

  async getAssessments(filter?: {
    searchQuery?: string;
    status?: BadgeAssessmentStatus | 'all';
  }): Promise<BadgeAssessmentItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 200));

    let results = [...this.assessments];

    if (filter?.status && filter.status !== 'all') {
      results = results.filter((a) => a.status === filter.status);
    }

    if (filter?.searchQuery) {
      const q = filter.searchQuery.trim().toLowerCase();
      results = results.filter(
        (a) =>
          a.studentName.toLowerCase().includes(q) ||
          a.memberId.toLowerCase().includes(q) ||
          a.badgeName.toLowerCase().includes(q) ||
          a.patrolName.toLowerCase().includes(q)
      );
    }

    return results.map((item) => ({
      id: item.id,
      studentId: item.studentId,
      studentName: item.studentName,
      memberId: item.memberId,
      patrolName: item.patrolName,
      rankDisplay: item.rankDisplay,
      section: item.section,
      badgeName: item.badgeName,
      badgeCategory: item.badgeCategory,
      status: item.status,
      statusDisplay: item.statusDisplay,
      submittedDate: item.submittedDate,
      assignedAssessorName: item.assignedAssessorName,
      assignedAssessorRole: item.assignedAssessorRole,
      targetSyllabusStage: item.targetSyllabusStage,
    }));
  }

  async getAssessmentById(id: string): Promise<BadgeAssessmentDetail | undefined> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const found = this.assessments.find((a) => a.id === id);
    if (!found) return undefined;
    return JSON.parse(JSON.stringify(found));
  }

  async recordDecision(
    payload: AssessmentDecisionPayload
  ): Promise<AssessmentDecisionResult> {
    await new Promise((resolve) => setTimeout(resolve, 600));

    if (payload.simulateFailure) {
      throw new Error(
        'Simulated testing board gateway error: Failed to record assessment decision. Tap Retry to test recovery.'
      );
    }

    const item = this.assessments.find((a) => a.id === payload.assessmentId);
    if (!item) {
      throw new Error(`Assessment with ID "${payload.assessmentId}" not found.`);
    }

    const nowStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }) + ', ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    let newStatus: BadgeAssessmentStatus;
    let newStatusDisplay: string;
    let message: string;

    if (payload.decision === 'approve') {
      newStatus = 'approved';
      newStatusDisplay = 'Approved & Certified';
      message = `Proficiency Badge "${item.badgeName}" successfully approved for ${item.studentName}.`;
      item.assessorComments = payload.assessorComments || 'All practical board criteria satisfactorily verified.';

      // Mark verified requirements
      item.requirements.forEach((req) => {
        if (payload.verifiedRequirementIds.includes(req.id)) {
          req.verified = true;
          req.verifiedBy = payload.assessorName;
          req.verifiedDate = nowStr.split(',')[0];
        }
      });
    } else if (payload.decision === 'reject') {
      newStatus = 'rejected';
      newStatusDisplay = 'Assessment Rejected';
      message = `Assessment rejected for ${item.studentName}. Rejection feedback recorded.`;
      item.rejectionReason = payload.reasonOrExplanation || 'Candidate did not meet standards.';
    } else {
      newStatus = 'needs_evidence';
      newStatusDisplay = 'Additional Evidence Requested';
      message = `Clarification and additional evidence requested from unit leader for ${item.studentName}.`;
      item.evidenceRequestExplanation = payload.reasonOrExplanation || 'Further field evidence required.';
    }

    item.status = newStatus;
    item.statusDisplay = newStatusDisplay;
    item.assignedAssessorName = payload.assessorName;
    item.assignedAssessorRole = payload.assessorRole;

    // Append to decision audit history
    item.history.unshift({
      id: `hist_${Date.now()}`,
      action:
        payload.decision === 'approve'
          ? 'Proficiency Badge Award Approved'
          : payload.decision === 'reject'
          ? 'Assessment Evaluation Rejected'
          : 'Additional Field Evidence Requested',
      actor: payload.assessorName,
      role: payload.assessorRole,
      timestamp: nowStr,
      notes: payload.reasonOrExplanation || payload.assessorComments,
    });

    const receiptId = `REC-BOARD-${Date.now().toString().slice(-6)}`;

    return {
      success: true,
      receiptId,
      assessmentId: payload.assessmentId,
      decision: payload.decision,
      status: newStatus,
      statusDisplay: newStatusDisplay,
      assessorName: payload.assessorName,
      assessorRole: payload.assessorRole,
      timestamp: new Date().toISOString(),
      message,
      isMockReceipt: true,
      disclaimer:
        'Frontend Prototype Receipt: Saved in local mock session. Cryptographic non-repudiation and permanent database ledger commits connect in Phase 2.',
    };
  }

  async getQueueMetrics(): Promise<AssessmentQueueMetrics> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return {
      total: this.assessments.length,
      pending: this.assessments.filter((a) => a.status === 'pending').length,
      inReview: this.assessments.filter((a) => a.status === 'in_review').length,
      needsEvidence: this.assessments.filter((a) => a.status === 'needs_evidence').length,
      approved: this.assessments.filter((a) => a.status === 'approved').length,
      rejected: this.assessments.filter((a) => a.status === 'rejected').length,
    };
  }
}

export const assessmentService: IAssessmentService = new MockAssessmentService();
