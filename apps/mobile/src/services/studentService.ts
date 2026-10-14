import {
  StudentDetail,
  StudentRecommendationPayload,
  StudentRecommendationResult,
  StudentSummary,
} from './types';

export interface StudentRosterMetrics {
  totalEnrolled: number;
  scoutsCount: number;
  guidesCount: number;
  averageAttendanceRate: number;
  activeThisMonth: number;
}

export interface IStudentService {
  getRosterMetrics(): Promise<StudentRosterMetrics>;
  getAssignedStudents(): Promise<StudentSummary[]>;
  getStudentById(id: string): Promise<StudentSummary | undefined>;
  getStudentDetail(id: string): Promise<StudentDetail | undefined>;
  submitRecommendation(
    payload: StudentRecommendationPayload
  ): Promise<StudentRecommendationResult>;
}

/**
 * MockStudentService provides realistic scout data representing
 * Patrol Cheetah, Patrol Falcon, and Patrol Tiger in 14th East Hyderabad Troop.
 */
class MockStudentService implements IStudentService {
  private metrics: StudentRosterMetrics = {
    totalEnrolled: 38,
    scoutsCount: 24,
    guidesCount: 14,
    averageAttendanceRate: 94.2,
    activeThisMonth: 36,
  };

  private students: StudentSummary[] = [
    {
      id: 'std_001',
      memberId: 'HSGA-TG-SC-2025-0101',
      fullName: 'Aarav Sharma',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rank: 'dwitiya_sopan',
      rankDisplay: 'Dwitiya Sopan',
      attendanceRate: 96,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_002',
      memberId: 'HSGA-TG-SC-2025-0102',
      fullName: 'Vikram Reddy',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rank: 'tritiya_sopan',
      rankDisplay: 'Tritiya Sopan',
      attendanceRate: 100,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_003',
      memberId: 'HSGA-TG-GD-2025-0201',
      fullName: 'Kavya Sree',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rank: 'pratham_sopan',
      rankDisplay: 'Pratham Sopan',
      attendanceRate: 92,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_004',
      memberId: 'HSGA-TG-SC-2025-0103',
      fullName: 'Mohammed Zeeshan',
      section: 'Scout',
      patrolName: 'Patrol Tiger',
      rank: 'dwitiya_sopan',
      rankDisplay: 'Dwitiya Sopan',
      attendanceRate: 88,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_005',
      memberId: 'HSGA-TG-GD-2025-0202',
      fullName: 'Ananya Rao',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rank: 'tritiya_sopan',
      rankDisplay: 'Tritiya Sopan',
      attendanceRate: 95,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_006',
      memberId: 'HSGA-TG-SC-2025-0104',
      fullName: 'Karthik Varma',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rank: 'pratham_sopan',
      rankDisplay: 'Pratham Sopan',
      attendanceRate: 90,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_007',
      memberId: 'HSGA-TG-SC-2025-0105',
      fullName: 'Sai Charan',
      section: 'Scout',
      patrolName: 'Patrol Tiger',
      rank: 'dwitiya_sopan',
      rankDisplay: 'Dwitiya Sopan',
      attendanceRate: 94,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
    {
      id: 'std_008',
      memberId: 'HSGA-TG-GD-2025-0203',
      fullName: 'Divya Teja',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rank: 'dwitiya_sopan',
      rankDisplay: 'Dwitiya Sopan',
      attendanceRate: 93,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
    },
  ];

  // In-memory student details database
  private studentDetailsMap: Record<string, StudentDetail> = {
    std_001: {
      id: 'std_001',
      memberId: 'HSGA-TG-SC-2025-0101',
      fullName: 'Aarav Sharma',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rank: 'dwitiya_sopan',
      rankDisplay: 'Dwitiya Sopan',
      attendanceRate: 96,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
      dob: '14 May 2011',
      parentContact: '+91 94400 11223',
      guardianName: 'Suresh Sharma (Father)',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      joinedDate: 'July 2024',
      paradesAttended: 24,
      totalParadesConducted: 25,
      syllabusStages: [
        {
          stageId: 'stg_pr',
          rank: 'pravesh',
          rankTitle: 'Pravesh (Investiture)',
          status: 'completed',
          requirementsCount: 6,
          completedCount: 6,
          requirements: [
            {
              id: 'req_pr_1',
              code: 'PR-01',
              title: 'Scout Movement & History',
              description: 'Knowledge of Lord Baden-Powell and HSGA state branch.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_2',
              code: 'PR-02',
              title: 'Scout Promise, Law & Motto',
              description: 'Recite and explain the 9 Scout Laws and motto Be Prepared.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_3',
              code: 'PR-03',
              title: 'Sign, Salute & Left Handshake',
              description: 'Demonstration of scout greeting protocol.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_4',
              code: 'PR-04',
              title: 'National Anthem & Scout Prayer',
              description: 'Singing Bharat Scouts Prayer and Jana Gana Mana correctly.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_5',
              code: 'PR-05',
              title: 'Uniform Code & Scarf Care',
              description: 'Correct uniform attire, belt buckle, and woggle wear.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_6',
              code: 'PR-06',
              title: 'Daily Good Turn Log',
              description: 'Submission of 30-day Daily Good Turn record diary.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
          ],
        },
        {
          stageId: 'stg_ps',
          rank: 'pratham_sopan',
          rankTitle: 'Pratham Sopan',
          status: 'completed',
          requirementsCount: 5,
          completedCount: 5,
          requirements: [
            {
              id: 'req_ps_1',
              code: 'PS-01',
              title: 'Basic Knotting (7 Knots)',
              description: 'Reef knot, Sheet bend, Clove hitch, Sheepshank, Bowline, Fisherman knot, Round turn.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ps_2',
              code: 'PS-02',
              title: 'Compass & Direction Finding',
              description: '16 points of the compass and finding North by noon sun.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ps_3',
              code: 'PS-03',
              title: 'First Aid Level 1',
              description: 'Treatment for cuts, burns, bleeding, and triangular arm sling.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ps_4',
              code: 'PS-04',
              title: 'Tracking & Trail Signs',
              description: 'Follow 500m trail made of woodcraft signs within 20 mins.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ps_5',
              code: 'PS-05',
              title: 'Troop Service & Drill',
              description: 'Patrol leader council duties and inspection parade drill.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
          ],
        },
        {
          stageId: 'stg_ds',
          rank: 'dwitiya_sopan',
          rankTitle: 'Dwitiya Sopan',
          status: 'in_progress',
          requirementsCount: 6,
          completedCount: 5,
          requirements: [
            {
              id: 'req_ds_1',
              code: 'DS-01',
              title: 'Pioneering Lashings',
              description: 'Square lashing, Shear lashing, and Diagonal lashing on camp trestle.',
              completed: true,
              verifiedDate: '14 Feb 2025',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ds_2',
              code: 'DS-02',
              title: 'Map Reading & Grid Survey',
              description: 'Identify conventional signs and take bearing from Survey of India sheet.',
              completed: true,
              verifiedDate: '20 Mar 2025',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ds_3',
              code: 'DS-03',
              title: 'Wilderness Cooking & Fire Safety',
              description: 'Light campfire in open and prepare patrol meal for two scouts.',
              completed: true,
              verifiedDate: '05 May 2025',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ds_4',
              code: 'DS-04',
              title: 'First Aid Level 2',
              description: 'Improvised stretcher drill, snake bite protocol, and CPR overview.',
              completed: true,
              verifiedDate: '12 Jul 2025',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ds_5',
              code: 'DS-05',
              title: '6km Patrol Expedition Hike',
              description: 'Complete 6km hike with route map log and nature observation diary.',
              completed: true,
              verifiedDate: '10 Sep 2025',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ds_6',
              code: 'DS-06',
              title: 'Proficiency Badge Qualification',
              description: 'Qualify for 1 Proficiency Badge (e.g. First Aid or Cook). Pending assessor exam.',
              completed: false,
            },
          ],
        },
        {
          stageId: 'stg_ts',
          rank: 'tritiya_sopan',
          rankTitle: 'Tritiya Sopan',
          status: 'locked',
          requirementsCount: 6,
          completedCount: 0,
          requirements: [
            {
              id: 'req_ts_1',
              code: 'TS-01',
              title: 'Tripod Lashing & Rope Tackle',
              description: 'Construct functional flagpole or signal tower using tripod lashing.',
              completed: false,
            },
            {
              id: 'req_ts_2',
              code: 'TS-02',
              title: 'Height & Distance Estimation',
              description: 'Estimate tree height and river width without optical instruments.',
              completed: false,
            },
            {
              id: 'req_ts_3',
              code: 'TS-03',
              title: '10km Cycle/Hike Expedition',
              description: 'Patrol expedition with overnight camp and written report.',
              completed: false,
            },
            {
              id: 'req_ts_4',
              code: 'TS-04',
              title: 'Community Development Service',
              description: '24 hours of documented community upliftment or tree plantation.',
              completed: false,
            },
            {
              id: 'req_ts_5',
              code: 'TS-05',
              title: 'Two Additional Proficiency Badges',
              description: 'Qualify for two group badges approved by District Board.',
              completed: false,
            },
            {
              id: 'req_ts_6',
              code: 'TS-06',
              title: 'District Assessment Board Exam',
              description: 'Appear before District Commissioner Board of Examiners.',
              completed: false,
            },
          ],
        },
      ],
      badges: [
        {
          id: 'bdg_01',
          badgeName: 'First Aid (Basic)',
          category: 'Public Service',
          status: 'verified',
          statusDisplay: 'Verified & Issued',
          awardedDate: '15 Sep 2026',
          assessorName: 'Dr. M. S. Rao',
          assessorRole: 'District St. John / HSGA Assessor',
        },
        {
          id: 'bdg_02',
          badgeName: 'Camp Cook',
          category: 'Craft & Woodcraft',
          status: 'verified',
          statusDisplay: 'Verified & Issued',
          awardedDate: '20 Jul 2026',
          assessorName: 'K. V. Rao',
          assessorRole: 'District Training Commissioner',
        },
        {
          id: 'bdg_03',
          badgeName: 'Pioneering Knotter',
          category: 'Scoutcraft',
          status: 'in_progress',
          statusDisplay: 'Assessment Pending',
          assessorName: 'Rajesh Varma',
          assessorRole: 'Scout Master (HWB)',
        },
      ],
      campsAttended: [
        {
          id: 'cmp_p_01',
          eventTitle: 'Hyderabad District Monsoon Patrol Camp 2025',
          level: 'District',
          dateRange: '12 Aug – 14 Aug 2025',
          location: 'Scout Bhavan, Domalguda',
          attendanceConfirmed: true,
        },
        {
          id: 'cmp_p_02',
          eventTitle: 'Amberpet Annual Unit Field Camp',
          level: 'Unit',
          dateRange: '03 Jan – 05 Jan 2026',
          location: 'Keesaragutta Forest Campsite',
          attendanceConfirmed: true,
        },
      ],
    },
    std_002: {
      id: 'std_002',
      memberId: 'HSGA-TG-SC-2025-0102',
      fullName: 'Vikram Reddy',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rank: 'tritiya_sopan',
      rankDisplay: 'Tritiya Sopan',
      attendanceRate: 100,
      status: 'active',
      lastSeenDate: '10 Oct 2026',
      dob: '21 Sep 2010',
      parentContact: '+91 98480 33445',
      guardianName: 'V. R. Reddy (Father)',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      joinedDate: 'June 2023',
      paradesAttended: 25,
      totalParadesConducted: 25,
      syllabusStages: [
        {
          stageId: 'stg_pr',
          rank: 'pravesh',
          rankTitle: 'Pravesh',
          status: 'completed',
          requirementsCount: 6,
          completedCount: 6,
          requirements: [],
        },
        {
          stageId: 'stg_ps',
          rank: 'pratham_sopan',
          rankTitle: 'Pratham Sopan',
          status: 'completed',
          requirementsCount: 5,
          completedCount: 5,
          requirements: [],
        },
        {
          stageId: 'stg_ds',
          rank: 'dwitiya_sopan',
          rankTitle: 'Dwitiya Sopan',
          status: 'completed',
          requirementsCount: 6,
          completedCount: 6,
          requirements: [],
        },
        {
          stageId: 'stg_ts',
          rank: 'tritiya_sopan',
          rankTitle: 'Tritiya Sopan',
          status: 'in_progress',
          requirementsCount: 6,
          completedCount: 5,
          requirements: [
            {
              id: 'req_ts_1',
              code: 'TS-01',
              title: 'Tripod Lashing & Rope Tackle',
              description: 'Construct functional signal tower with guy ropes.',
              completed: true,
              verifiedDate: '12 Sep 2026',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ts_2',
              code: 'TS-02',
              title: 'Height & Distance Estimation',
              description: 'Accurate estimation within 10% error margin.',
              completed: true,
              verifiedDate: '12 Sep 2026',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ts_3',
              code: 'TS-03',
              title: '10km Cycle Expedition',
              description: 'Route report from Amberpet to Uppal lake and return.',
              completed: true,
              verifiedDate: '28 Sep 2026',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ts_4',
              code: 'TS-04',
              title: 'Community Upliftment Service',
              description: '24 hours recorded school sanitation project.',
              completed: true,
              verifiedDate: '05 Oct 2026',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ts_5',
              code: 'TS-05',
              title: 'Two Group Badges',
              description: 'First Aid and Ambulance badge verified.',
              completed: true,
              verifiedDate: '08 Oct 2026',
              verifiedBy: 'Dr. M. S. Rao (Assessor)',
            },
            {
              id: 'req_ts_6',
              code: 'TS-06',
              title: 'District Assessment Board Exam',
              description: 'Practical interview before District Commissioner Board.',
              completed: false,
            },
          ],
        },
      ],
      badges: [
        {
          id: 'bdg_04',
          badgeName: 'First Aid (Advanced)',
          category: 'Public Service',
          status: 'verified',
          statusDisplay: 'Verified',
          awardedDate: '08 Oct 2026',
          assessorName: 'Dr. M. S. Rao',
        },
        {
          id: 'bdg_05',
          badgeName: 'Patrol Leader Leadership',
          category: 'Leadership',
          status: 'verified',
          statusDisplay: 'Verified',
          awardedDate: '12 Jun 2026',
          assessorName: 'Rajesh Varma',
        },
      ],
      campsAttended: [
        {
          id: 'cmp_p_03',
          eventTitle: 'State Pre-Jamboree Selection Camp 2026',
          level: 'State',
          dateRange: '18 Sep – 21 Sep 2026',
          location: 'Ananthagiri Hills, Vikarabad',
          attendanceConfirmed: true,
        },
      ],
    },
  };

  async getRosterMetrics(): Promise<StudentRosterMetrics> {
    return Promise.resolve({ ...this.metrics });
  }

  async getAssignedStudents(): Promise<StudentSummary[]> {
    return Promise.resolve([...this.students]);
  }

  async getStudentById(id: string): Promise<StudentSummary | undefined> {
    return Promise.resolve(this.students.find((s) => s.id === id));
  }

  async getStudentDetail(id: string): Promise<StudentDetail | undefined> {
    const detail = this.studentDetailsMap[id];
    if (detail) {
      return Promise.resolve({ ...detail });
    }

    // Dynamic fallback builder for any other student in the roster
    const summary = this.students.find((s) => s.id === id);
    if (!summary) return Promise.resolve(undefined);

    const generatedDetail: StudentDetail = {
      ...summary,
      dob: '10 Jan 2011',
      parentContact: '+91 98490 99887',
      guardianName: 'Parent / Guardian',
      schoolName: 'Govt Model High School, Amberpet',
      unitName: '14th East Hyderabad Scout Troop',
      joinedDate: 'August 2024',
      paradesAttended: Math.round((summary.attendanceRate / 100) * 25),
      totalParadesConducted: 25,
      syllabusStages: [
        {
          stageId: 'stg_pr',
          rank: 'pravesh',
          rankTitle: 'Pravesh (Investiture)',
          status: 'completed',
          requirementsCount: 6,
          completedCount: 6,
          requirements: [
            {
              id: 'req_pr_1',
              code: 'PR-01',
              title: 'Scout Movement & History',
              description: 'Knowledge of Lord Baden-Powell and HSGA state branch.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_pr_2',
              code: 'PR-02',
              title: 'Scout Promise, Law & Motto',
              description: 'Recite and explain the 9 Scout Laws and motto Be Prepared.',
              completed: true,
              verifiedDate: '15 Aug 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
          ],
        },
        {
          stageId: 'stg_ps',
          rank: 'pratham_sopan',
          rankTitle: 'Pratham Sopan',
          status:
            summary.rank === 'pratham_sopan'
              ? 'in_progress'
              : 'completed',
          requirementsCount: 5,
          completedCount: summary.rank === 'pratham_sopan' ? 4 : 5,
          requirements: [
            {
              id: 'req_ps_1',
              code: 'PS-01',
              title: 'Basic Knotting (7 Knots)',
              description: 'Reef knot, Sheet bend, Clove hitch, Bowline, Round turn.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
            {
              id: 'req_ps_2',
              code: 'PS-02',
              title: 'Compass & Direction Finding',
              description: '16 points of the compass and finding North by sun.',
              completed: true,
              verifiedDate: '10 Dec 2024',
              verifiedBy: 'Rajesh Varma (SM)',
            },
          ],
        },
        {
          stageId: 'stg_ds',
          rank: 'dwitiya_sopan',
          rankTitle: 'Dwitiya Sopan',
          status:
            summary.rank === 'pratham_sopan'
              ? 'locked'
              : summary.rank === 'dwitiya_sopan'
              ? 'in_progress'
              : 'completed',
          requirementsCount: 6,
          completedCount:
            summary.rank === 'pratham_sopan'
              ? 0
              : summary.rank === 'dwitiya_sopan'
              ? 5
              : 6,
          requirements: [
            {
              id: 'req_ds_1',
              code: 'DS-01',
              title: 'Pioneering Lashings',
              description: 'Square lashing, Shear lashing, and Diagonal lashing.',
              completed: summary.rank !== 'pratham_sopan',
              verifiedDate: summary.rank !== 'pratham_sopan' ? '14 Feb 2025' : undefined,
              verifiedBy: summary.rank !== 'pratham_sopan' ? 'Rajesh Varma (SM)' : undefined,
            },
            {
              id: 'req_ds_2',
              code: 'DS-02',
              title: 'First Aid Level 2',
              description: 'Improvised stretcher drill and snake bite protocol.',
              completed: summary.rank !== 'pratham_sopan',
              verifiedDate: summary.rank !== 'pratham_sopan' ? '12 Jul 2025' : undefined,
              verifiedBy: summary.rank !== 'pratham_sopan' ? 'Rajesh Varma (SM)' : undefined,
            },
          ],
        },
        {
          stageId: 'stg_ts',
          rank: 'tritiya_sopan',
          rankTitle: 'Tritiya Sopan',
          status:
            summary.rank === 'tritiya_sopan'
              ? 'in_progress'
              : 'locked',
          requirementsCount: 6,
          completedCount: summary.rank === 'tritiya_sopan' ? 5 : 0,
          requirements: [
            {
              id: 'req_ts_1',
              code: 'TS-01',
              title: 'Tripod Lashing & Signal Tower',
              description: 'Construct functional tripod signal tower with guy ropes.',
              completed: summary.rank === 'tritiya_sopan',
              verifiedDate: summary.rank === 'tritiya_sopan' ? '12 Sep 2026' : undefined,
              verifiedBy: summary.rank === 'tritiya_sopan' ? 'Rajesh Varma (SM)' : undefined,
            },
            {
              id: 'req_ts_2',
              code: 'TS-02',
              title: '10km Cycle/Hike Expedition',
              description: 'Patrol expedition log report and route mapping.',
              completed: summary.rank === 'tritiya_sopan',
              verifiedDate: summary.rank === 'tritiya_sopan' ? '28 Sep 2026' : undefined,
              verifiedBy: summary.rank === 'tritiya_sopan' ? 'Rajesh Varma (SM)' : undefined,
            },
          ],
        },
      ],
      badges: [
        {
          id: 'bdg_dyn_1',
          badgeName: 'First Aid (Basic)',
          category: 'Public Service',
          status: 'verified',
          statusDisplay: 'Verified',
          awardedDate: '10 Aug 2026',
          assessorName: 'Dr. M. S. Rao',
        },
      ],
      campsAttended: [
        {
          id: 'cmp_dyn_1',
          eventTitle: 'District Weekend Knotcraft Rally',
          level: 'District',
          dateRange: '02 Aug – 03 Aug 2026',
          location: 'Scout Bhavan, Domalguda',
          attendanceConfirmed: true,
        },
      ],
    };

    // Cache generated detail in memory to preserve subsequent recommendations and edits
    this.studentDetailsMap[id] = generatedDetail;
    return Promise.resolve({ ...generatedDetail });
  }

  async submitRecommendation(
    payload: StudentRecommendationPayload
  ): Promise<StudentRecommendationResult> {
    await new Promise((resolve) => setTimeout(resolve, 800));

    if (payload.simulateFailure) {
      throw new Error(
        'Simulated network timeout: Failed to reach State Recommendation Registry. Please retry.'
      );
    }

    // Update in-memory badges/recommendation state if student exists
    const detail = this.studentDetailsMap[payload.studentId];
    if (detail) {
      detail.badges.unshift({
        id: `bdg_rec_${Date.now()}`,
        badgeName: `${payload.targetRankTitle} Assessment Recommendation`,
        category: 'Advancement',
        status: 'recommended',
        statusDisplay: 'Recommended to District Board',
        awardedDate: payload.submissionDate,
        assessorName: payload.submittingLeaderName,
        assessorRole: 'Unit Leader Nomination',
      });
    }

    return Promise.resolve({
      success: true,
      recommendationId: `REC-MOCK-${Date.now().toString().slice(-6)}`,
      studentId: payload.studentId,
      status: 'recommended',
      message: `Recommendation for ${payload.studentName} logged successfully in Frontend Mock Mode.`,
      serverTimestamp: new Date().toISOString(),
      isMockResponse: true,
    });
  }
}

export const studentService: IStudentService = new MockStudentService();
