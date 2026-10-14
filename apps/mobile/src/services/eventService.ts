import {
  ActivityItem,
  CampEvent,
  CampEventDetail,
  CampMusterItem,
  CampMusterSubmissionResult,
  CampRegistrationPayload,
  CampRegistrationResult,
  EventCategory,
  EventLevel,
  OfflineRegistrationDraft,
  ParticipantEligibility,
  PendingTask,
} from './types';

export interface IEventService {
  getUpcomingCamp(): Promise<CampEvent>;
  getPendingTasks(): Promise<PendingTask[]>;
  getRecentActivities(): Promise<ActivityItem[]>;
  getEvents(filter?: {
    searchQuery?: string;
    level?: EventLevel | 'all';
    category?: EventCategory | 'all';
    timeFilter?: 'upcoming' | 'past' | 'all';
  }): Promise<CampEvent[]>;
  getEventDetail(id: string): Promise<CampEventDetail | undefined>;
  getEventEligibility(eventId: string): Promise<ParticipantEligibility[]>;
  registerParticipants(payload: CampRegistrationPayload): Promise<CampRegistrationResult>;
  getEventMusterRoll(eventId: string): Promise<CampMusterItem[]>;
  submitMusterRoll(eventId: string, items: CampMusterItem[]): Promise<CampMusterSubmissionResult>;
  getOfflineDrafts(): Promise<OfflineRegistrationDraft[]>;
  saveOfflineDraft(draft: {
    eventId: string;
    eventTitle: string;
    studentIds: string[];
    contingentLeaderName: string;
    emergencyContactPhone: string;
  }): Promise<OfflineRegistrationDraft>;
  syncOfflineDraft(draftId: string): Promise<CampRegistrationResult>;
  discardOfflineDraft(draftId: string): Promise<boolean>;
}

class MockEventService implements IEventService {
  private upcomingCamp: CampEvent = {
    id: 'camp_tg_2026_01',
    title: 'Telangana State Scout Rally & Camporee 2026',
    level: 'state',
    levelDisplay: 'State Branch Level',
    category: 'camp',
    categoryDisplay: 'State Camporee',
    location: 'Ananthagiri Hills Campsite, Vikarabad',
    startDate: '2026-10-28',
    endDate: '2026-11-01',
    dateRangeDisplay: '28 Oct – 01 Nov 2026 (5 Days)',
    seatsRemaining: 12,
    totalCapacity: 24,
    status: 'registration_open',
    statusDisplay: 'Open for Registration',
    organizer: 'Hindustan Scouts & Guides Association, State HQ',
    circularRef: 'HSGA/TSB/CIR-2026/048',
    feeDisplay: 'Rs. 450 per Scout (Lodging, Mess & Scarf)',
    isPastEvent: false,
  };

  private events: CampEventDetail[] = [
    {
      id: 'camp_tg_2026_01',
      title: 'Telangana State Scout Rally & Camporee 2026',
      level: 'state',
      levelDisplay: 'State Branch Level',
      category: 'camp',
      categoryDisplay: 'State Camporee',
      location: 'Ananthagiri Hills Campsite, Vikarabad',
      startDate: '2026-10-28',
      endDate: '2026-11-01',
      dateRangeDisplay: '28 Oct – 01 Nov 2026 (5 Days)',
      seatsRemaining: 12,
      totalCapacity: 24,
      status: 'registration_open',
      statusDisplay: 'Open for Registration',
      organizer: 'HSGA Telangana State Headquarters',
      circularRef: 'HSGA/TSB/CIR-2026/048',
      feeDisplay: 'Rs. 450 per Scout (Lodging, Mess & Scarf)',
      isPastEvent: false,
      description:
        'The premier annual state gathering bringing together Scout and Guide contingents from all 33 districts of Telangana. Activities feature pioneering challenges, wilderness navigation, campfire competitions, and state badge assessment boards.',
      registrationClosesDate: '22 Oct 2026',
      eligibleSections: ['Scout', 'Guide', 'Patrol Leader'],
      prerequisiteSummary: 'Minimum Pratham Sopan completed with 80% parade attendance and medical clearance.',
      requiredDocuments: [
        'HSGA State Enrolment Identity Card',
        'Signed Parent / Guardian Travel Consent Form',
        'Registered Medical Practitioner Fitness Certificate',
        'Troop Leader Recommendation Slip',
      ],
      requiredGear: [
        'Complete Official Scout / Guide Uniform with Scarf & Woggle',
        'Ground sheet, sleeping bag and waterproof poncho',
        'Personal mess kit (plate, mug, cutlery)',
        'First Aid pouch, whistle, compass and inspection stave',
      ],
      quotaText: '12 of 24 allocated troop contingent berths remaining',
      contactPersonName: 'Shri R. V. Narayana Rao',
      contactPersonPhone: '+91 94400 55667',
      circularSummary:
        'Official State Circular #48 detailing contingent reporting schedule, transport arrangements from Vikarabad Railway Station, and daily camp routine.',
    },
    {
      id: 'cmp_hyd_2026_02',
      title: 'Hyderabad District Pre-Jamboree Selection Camp',
      level: 'district',
      levelDisplay: 'District Level',
      category: 'camp',
      categoryDisplay: 'Selection Camp',
      location: 'Scout Bhavan, Domalguda, Hyderabad',
      startDate: '2026-11-14',
      endDate: '2026-11-16',
      dateRangeDisplay: '14 Nov – 16 Nov 2026 (3 Days)',
      seatsRemaining: 6,
      totalCapacity: 18,
      status: 'upcoming',
      statusDisplay: 'Registration Opening Soon',
      organizer: 'Hyderabad District Scout Association Council',
      circularRef: 'HSGA/HYD/PRE-JAMB/012',
      feeDisplay: 'Rs. 250 per Scout (Camp Meals & Insignia)',
      isPastEvent: false,
      description:
        'Intensive testing and selection weekend for scouts nominated for the upcoming National Scout Jamboree contingent. Evaluators will assess march-past drill, pioneering knots, campfire presentation, and field campcraft.',
      registrationClosesDate: '08 Nov 2026',
      eligibleSections: ['Scout', 'Guide', 'Patrol Leader'],
      prerequisiteSummary: 'Dwitiya Sopan or Tritiya Sopan candidate with high parade attendance.',
      requiredDocuments: [
        'Troop Log Book with verified good turns',
        'Parent Consent Declaration',
      ],
      requiredGear: [
        'Scout Uniform & PT kit',
        'Pioneering cord and notebook',
      ],
      quotaText: '6 District Berths allocated for 14th East Hyderabad Troop',
      contactPersonName: 'K. V. Rao (District Commissioner)',
      contactPersonPhone: '+91 98480 22334',
      circularSummary: 'Guidelines for district selection tests and patrol leadership rubrics.',
    },
    {
      id: 'trn_hyd_2026_03',
      title: 'District Patrol Leader Council & Training Weekend',
      level: 'district',
      levelDisplay: 'District Level',
      category: 'training',
      categoryDisplay: 'Leadership Training',
      location: 'Amberpet Scout Grounds, Hyderabad',
      startDate: '2026-11-21',
      endDate: '2026-11-22',
      dateRangeDisplay: '21 Nov – 22 Nov 2026 (2 Days)',
      seatsRemaining: 8,
      totalCapacity: 15,
      status: 'registration_open',
      statusDisplay: 'Open for Registration',
      organizer: 'District Training Commissioner Desk',
      circularRef: 'HSGA/HYD/PLC-TRN/009',
      feeDisplay: 'No Fee (Supported by District Training Fund)',
      isPastEvent: false,
      description:
        'Leadership workshop for active Patrol Leaders and Seconds on troop governance, patrol system administration, emergency drill management, and peer training methodologies.',
      registrationClosesDate: '17 Nov 2026',
      eligibleSections: ['Patrol Leader', 'Scout', 'Guide'],
      prerequisiteSummary: 'Appointed Patrol Leader or Assistant Patrol Leader in active unit.',
      requiredDocuments: ['Unit Scout Master Nomination Letter'],
      requiredGear: ['Uniform, notebook, stave, patrol flag'],
      quotaText: '8 of 15 leadership seats remaining',
      contactPersonName: 'Dr. M. S. Rao (Assessor)',
      contactPersonPhone: '+91 94410 88776',
      circularSummary: 'Training module syllabus and weekend patrol leadership schedule.',
    },
    {
      id: 'cmp_unt_2026_04',
      title: 'Unit Autumn Wilderness Camp & Patrol Challenge',
      level: 'unit',
      levelDisplay: 'Troop Unit Level',
      category: 'camp',
      categoryDisplay: 'Unit Field Camp',
      location: 'Keesaragutta Forest Reserve Campsite',
      startDate: '2026-12-05',
      endDate: '2026-12-07',
      dateRangeDisplay: '05 Dec – 07 Dec 2026 (3 Days)',
      seatsRemaining: 16,
      totalCapacity: 32,
      status: 'registration_open',
      statusDisplay: 'Open for Registration',
      organizer: '14th East Hyderabad Scout Troop',
      circularRef: 'HSGA/14EH/AUTUMN-2026',
      feeDisplay: 'Unit Activity Fund Funded (Mess Contribution Rs. 150)',
      isPastEvent: false,
      description:
        'Troop autumn camp focused on practical advancement: Dwitiya Sopan 6km expedition hike, campfire cooking, nature observation log diary, and patrol pioneering projects.',
      registrationClosesDate: '30 Nov 2026',
      eligibleSections: ['Scout', 'Guide'],
      prerequisiteSummary: 'All enrolled unit scouts with active attendance.',
      requiredDocuments: ['Emergency Medical Contact Slip', 'Parent Permission Slip'],
      requiredGear: ['Mess kit, tent pegs, change of clothes, inspection stave'],
      quotaText: '16 of 32 unit berths remaining across Cheetah, Falcon & Tiger patrols',
      contactPersonName: 'Rajesh Varma (Scout Master)',
      contactPersonPhone: '+91 98490 11223',
      circularSummary: 'Troop camp schedule, transport from school gate, and patrol gear list.',
    },
    {
      id: 'cir_tg_2026_05',
      title: 'State Circular 052: Rajya Puraskar Directives & Standards',
      level: 'state',
      levelDisplay: 'State Branch Level',
      category: 'circular',
      categoryDisplay: 'Official Circular',
      location: 'State Headquarters Secretarial Desk, Hyderabad',
      startDate: '2026-10-12',
      endDate: '2026-10-31',
      dateRangeDisplay: 'Effective October 2026',
      seatsRemaining: 0,
      status: 'registration_closed',
      statusDisplay: 'Official Directive Published',
      organizer: 'HSGA State Training Commissioner',
      circularRef: 'HSGA/TSB/CIR-2026/052',
      feeDisplay: 'Not Applicable (HQ Directive)',
      isPastEvent: false,
      description:
        'Mandatory state directives on eligibility prerequisites, qualifying testing camp durations, and board examiner panels for scouts nominated for the Governor Award (Rajya Puraskar).',
      registrationClosesDate: '31 Oct 2026',
      eligibleSections: ['Scout', 'Guide', 'Rover', 'Ranger'],
      prerequisiteSummary: 'Active Scout Masters, Guide Captains, and District Commissioners.',
      requiredDocuments: ['HQ Reference Portal Document'],
      requiredGear: [],
      quotaText: 'Statewide notification for all recognized school units',
      contactPersonName: 'State Training Commissioner',
      contactPersonPhone: '+91 040 2322 4455',
      circularSummary: 'Executive circular defining Rajya Puraskar testing criteria and dates.',
    },
    {
      id: 'pst_cmp_2026_06',
      title: 'Hyderabad District Monsoon Patrol Camp 2025',
      level: 'district',
      levelDisplay: 'District Level',
      category: 'camp',
      categoryDisplay: 'Past District Camp',
      location: 'Scout Bhavan, Domalguda',
      startDate: '2025-08-12',
      endDate: '2025-08-14',
      dateRangeDisplay: '12 Aug – 14 Aug 2025 (3 Days)',
      seatsRemaining: 0,
      totalCapacity: 30,
      status: 'completed',
      statusDisplay: 'Camp Completed',
      organizer: 'Hyderabad District Council',
      circularRef: 'HSGA/HYD/MONSOON-2025',
      feeDisplay: 'Completed',
      isPastEvent: true,
      description: 'Monsoon outdoor bivouac camp successfully concluded with 28 scouts certified.',
      registrationClosesDate: '05 Aug 2025',
      eligibleSections: ['Scout', 'Guide'],
      prerequisiteSummary: 'Pravesh completed.',
      requiredDocuments: ['Archive Records'],
      requiredGear: [],
      quotaText: 'Event concluded and muster roll archived',
      contactPersonName: 'District Secretariat',
      contactPersonPhone: '+91 040 2765 1122',
      circularSummary: 'Historical record of Monsoon 2025 Patrol Camp.',
    },
    {
      id: 'pst_cmp_2026_07',
      title: 'Telangana State Golden Jubilee Mega Rally 2025',
      level: 'state',
      levelDisplay: 'State Branch Level',
      category: 'rally',
      categoryDisplay: 'Past State Rally',
      location: 'Parade Ground, Secunderabad',
      startDate: '2025-01-15',
      endDate: '2025-01-18',
      dateRangeDisplay: '15 Jan – 18 Jan 2025 (4 Days)',
      seatsRemaining: 0,
      totalCapacity: 200,
      status: 'completed',
      statusDisplay: 'Event Completed',
      organizer: 'HSGA Telangana State Branch',
      circularRef: 'HSGA/TSB/RALLY-2025',
      feeDisplay: 'Completed',
      isPastEvent: true,
      description: 'Grand jubilee rally attended by 1,200 scouts and guides across Telangana state.',
      registrationClosesDate: '05 Jan 2025',
      eligibleSections: ['Scout', 'Guide', 'Rover', 'Ranger'],
      prerequisiteSummary: 'Pratham Sopan minimum.',
      requiredDocuments: ['Historical Archive'],
      requiredGear: [],
      quotaText: 'Event concluded and certificates issued',
      contactPersonName: 'State Headquarters',
      contactPersonPhone: '+91 040 2322 4455',
      circularSummary: 'Archive record of 2025 State Golden Jubilee Rally.',
    },
  ];

  private pendingTasks: PendingTask[] = [
    {
      id: 'tsk_01',
      title: 'First Aid Badge Practical Assessment',
      category: 'assessment',
      categoryDisplay: 'Badge Assessment',
      dueDate: '16 Oct 2026',
      priority: 'high',
      status: 'pending',
      count: 3,
    },
    {
      id: 'tsk_02',
      title: 'State Camporee Unit Nomination Review',
      category: 'camp',
      categoryDisplay: 'Camp Nomination',
      dueDate: '20 Oct 2026',
      priority: 'high',
      status: 'pending',
      count: 1,
    },
    {
      id: 'tsk_03',
      title: 'Flag Ceremony Patrol Duty Schedule',
      category: 'attendance',
      categoryDisplay: 'Duty Roster',
      dueDate: '18 Oct 2026',
      priority: 'normal',
      status: 'in_progress',
    },
  ];

  private recentActivities: ActivityItem[] = [
    {
      id: 'act_01',
      title: 'Syllabus Verification Completed',
      subtitle: 'Dwitiya Sopan pioneering & map reading verified for Aarav Sharma',
      timestampDisplay: 'Yesterday at 04:30 PM',
      type: 'training',
    },
    {
      id: 'act_02',
      title: 'Saturday Troop Meeting Attendance Submitted',
      subtitle: 'Amberpet Campus geofence: 36 of 38 scouts marked present',
      timestampDisplay: '10 Oct at 02:22 PM',
      type: 'attendance',
    },
    {
      id: 'act_03',
      title: 'Camp Registration Recommended',
      subtitle: '6 Scouts recommended for District Pre-Jamboree Selection Camp',
      timestampDisplay: '08 Oct at 11:15 AM',
      type: 'badge',
    },
    {
      id: 'act_04',
      title: 'State Headquarters Circular Received',
      subtitle: 'Guidelines for Rajya Puraskar testing camps published',
      timestampDisplay: '06 Oct at 09:00 AM',
      type: 'announcement',
    },
  ];

  // In-memory muster roll stores per event
  private musterRollStore: Record<string, CampMusterItem[]> = {
    camp_tg_2026_01: [
      {
        studentId: 'std_001',
        studentName: 'Aarav Sharma',
        memberId: 'HSGA-TG-SC-2025-0101',
        section: 'Scout',
        patrolName: 'Patrol Cheetah',
        rankDisplay: 'Dwitiya Sopan',
        status: 'present',
        checkInTime: '28 Oct 2026, 08:30 AM',
        remarks: 'Medical form and gear verified at gate',
      },
      {
        studentId: 'std_002',
        studentName: 'Vikram Reddy',
        memberId: 'HSGA-TG-SC-2025-0102',
        section: 'Scout',
        patrolName: 'Patrol Cheetah',
        rankDisplay: 'Tritiya Sopan',
        status: 'present',
        checkInTime: '28 Oct 2026, 08:35 AM',
        remarks: 'Patrol Leader contingent flag bearer',
      },
      {
        studentId: 'std_003',
        studentName: 'Kavya Sree',
        memberId: 'HSGA-TG-GD-2025-0201',
        section: 'Guide',
        patrolName: 'Patrol Falcon',
        rankDisplay: 'Pratham Sopan',
        status: 'not_marked',
      },
      {
        studentId: 'std_005',
        studentName: 'Ananya Rao',
        memberId: 'HSGA-TG-GD-2025-0202',
        section: 'Guide',
        patrolName: 'Patrol Falcon',
        rankDisplay: 'Tritiya Sopan',
        status: 'present',
        checkInTime: '28 Oct 2026, 08:45 AM',
      },
      {
        studentId: 'std_007',
        studentName: 'Sai Charan',
        memberId: 'HSGA-TG-SC-2025-0105',
        section: 'Scout',
        patrolName: 'Patrol Tiger',
        rankDisplay: 'Dwitiya Sopan',
        status: 'absent',
        remarks: 'Reported travel fever; leave approved',
      },
    ],
  };

  // In-memory offline draft store
  private offlineDrafts: OfflineRegistrationDraft[] = [];

  async getUpcomingCamp(): Promise<CampEvent> {
    return Promise.resolve(this.upcomingCamp);
  }

  async getPendingTasks(): Promise<PendingTask[]> {
    return Promise.resolve(this.pendingTasks);
  }

  async getRecentActivities(): Promise<ActivityItem[]> {
    return Promise.resolve(this.recentActivities);
  }

  async getEvents(filter?: {
    searchQuery?: string;
    level?: EventLevel | 'all';
    category?: EventCategory | 'all';
    timeFilter?: 'upcoming' | 'past' | 'all';
  }): Promise<CampEvent[]> {
    await new Promise((r) => setTimeout(r, 200));

    let list: CampEvent[] = this.events.map((e) => ({
      id: e.id,
      title: e.title,
      level: e.level,
      levelDisplay: e.levelDisplay,
      category: e.category,
      categoryDisplay: e.categoryDisplay,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      dateRangeDisplay: e.dateRangeDisplay,
      seatsRemaining: e.seatsRemaining,
      totalCapacity: e.totalCapacity,
      status: e.status,
      statusDisplay: e.statusDisplay,
      organizer: e.organizer,
      circularRef: e.circularRef,
      feeDisplay: e.feeDisplay,
      isPastEvent: e.isPastEvent,
    }));

    if (filter?.timeFilter && filter.timeFilter !== 'all') {
      if (filter.timeFilter === 'upcoming') {
        list = list.filter((e) => !e.isPastEvent);
      } else if (filter.timeFilter === 'past') {
        list = list.filter((e) => e.isPastEvent);
      }
    }

    if (filter?.level && filter.level !== 'all') {
      list = list.filter((e) => e.level === filter.level);
    }

    if (filter?.category && filter.category !== 'all') {
      list = list.filter((e) => e.category === filter.category);
    }

    if (filter?.searchQuery) {
      const q = filter.searchQuery.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          (e.circularRef && e.circularRef.toLowerCase().includes(q)) ||
          (e.organizer && e.organizer.toLowerCase().includes(q))
      );
    }

    return list;
  }

  async getEventDetail(id: string): Promise<CampEventDetail | undefined> {
    await new Promise((r) => setTimeout(r, 150));
    const found = this.events.find((e) => e.id === id);
    if (!found) return undefined;
    return JSON.parse(JSON.stringify(found));
  }

  async getEventEligibility(eventId: string): Promise<ParticipantEligibility[]> {
    await new Promise((r) => setTimeout(r, 150));
    // Provide eligibility evaluation across troop roster
    return [
      {
        studentId: 'std_001',
        studentName: 'Aarav Sharma',
        memberId: 'HSGA-TG-SC-2025-0101',
        section: 'Scout',
        rankDisplay: 'Dwitiya Sopan',
        patrolName: 'Patrol Cheetah',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Meets minimum Dwitiya Sopan rank & 96% parade attendance threshold.',
        attendanceRate: 96,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_002',
        studentName: 'Vikram Reddy',
        memberId: 'HSGA-TG-SC-2025-0102',
        section: 'Scout',
        rankDisplay: 'Tritiya Sopan',
        patrolName: 'Patrol Cheetah',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Senior Patrol Leader with 100% attendance and outdoor badge certifications.',
        attendanceRate: 100,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_003',
        studentName: 'Kavya Sree',
        memberId: 'HSGA-TG-GD-2025-0201',
        section: 'Guide',
        rankDisplay: 'Pratham Sopan',
        patrolName: 'Patrol Falcon',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Guide section quota eligible with 92% attendance.',
        attendanceRate: 92,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_004',
        studentName: 'Mohammed Zeeshan',
        memberId: 'HSGA-TG-SC-2025-0103',
        section: 'Scout',
        rankDisplay: 'Dwitiya Sopan',
        patrolName: 'Patrol Tiger',
        status: 'requires_manual_review',
        statusDisplay: 'Manual Review',
        reason: '88% attendance is below 90% preferred guideline; troop leader review recommended.',
        attendanceRate: 88,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_005',
        studentName: 'Ananya Rao',
        memberId: 'HSGA-TG-GD-2025-0202',
        section: 'Guide',
        rankDisplay: 'Tritiya Sopan',
        patrolName: 'Patrol Falcon',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Senior Guide with Tritiya Sopan and 95% parade attendance.',
        attendanceRate: 95,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_006',
        studentName: 'Karthik Varma',
        memberId: 'HSGA-TG-SC-2025-0104',
        section: 'Scout',
        rankDisplay: 'Pratham Sopan',
        patrolName: 'Patrol Cheetah',
        status: 'requires_manual_review',
        statusDisplay: 'Manual Review',
        reason: 'Pratham Sopan completed; pending overnight field camp safety clearance check.',
        attendanceRate: 90,
        meetsPrerequisites: false,
      },
      {
        studentId: 'std_007',
        studentName: 'Sai Charan',
        memberId: 'HSGA-TG-SC-2025-0105',
        section: 'Scout',
        rankDisplay: 'Dwitiya Sopan',
        patrolName: 'Patrol Tiger',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Dwitiya Sopan with 94% parade attendance.',
        attendanceRate: 94,
        meetsPrerequisites: true,
      },
      {
        studentId: 'std_008',
        studentName: 'Divya Teja',
        memberId: 'HSGA-TG-GD-2025-0203',
        section: 'Guide',
        rankDisplay: 'Dwitiya Sopan',
        patrolName: 'Patrol Falcon',
        status: 'eligible',
        statusDisplay: 'Eligible',
        reason: 'Dwitiya Sopan with 93% parade attendance.',
        attendanceRate: 93,
        meetsPrerequisites: true,
      },
    ];
  }

  async registerParticipants(
    payload: CampRegistrationPayload
  ): Promise<CampRegistrationResult> {
    await new Promise((r) => setTimeout(r, 600));

    if (payload.simulateFailure) {
      throw new Error(
        'Simulated network timeout: Failed to submit contingent registration to State Camp Secretariat. Tap Retry to recover.'
      );
    }

    const receiptId = `REG-CAMP-${Date.now().toString().slice(-6)}`;

    // If seats available, decrement seatsRemaining
    const event = this.events.find((e) => e.id === payload.eventId);
    if (event && event.seatsRemaining >= payload.selectedStudentIds.length) {
      event.seatsRemaining -= payload.selectedStudentIds.length;
    }

    return {
      success: true,
      registrationId: receiptId,
      eventId: payload.eventId,
      contingentCount: payload.selectedStudentIds.length,
      status: payload.isDraft ? 'draft_saved' : 'registered',
      timestamp: new Date().toISOString(),
      message: `Contingent of ${payload.selectedStudentIds.length} scouts successfully registered for "${payload.eventTitle}".`,
      isMockReceipt: true,
      disclaimer:
        'Frontend Prototype Receipt: Saved in local mock session. Official acceptance subject to State Headquarters verification and hardcopy consent form submission.',
    };
  }

  async getEventMusterRoll(eventId: string): Promise<CampMusterItem[]> {
    await new Promise((r) => setTimeout(r, 150));
    const list = this.musterRollStore[eventId];
    if (list) return JSON.parse(JSON.stringify(list));

    // Fallback baseline muster roll
    return [
      {
        studentId: 'std_001',
        studentName: 'Aarav Sharma',
        memberId: 'HSGA-TG-SC-2025-0101',
        section: 'Scout',
        patrolName: 'Patrol Cheetah',
        rankDisplay: 'Dwitiya Sopan',
        status: 'not_marked',
      },
      {
        studentId: 'std_002',
        studentName: 'Vikram Reddy',
        memberId: 'HSGA-TG-SC-2025-0102',
        section: 'Scout',
        patrolName: 'Patrol Cheetah',
        rankDisplay: 'Tritiya Sopan',
        status: 'not_marked',
      },
    ];
  }

  async submitMusterRoll(
    eventId: string,
    items: CampMusterItem[]
  ): Promise<CampMusterSubmissionResult> {
    await new Promise((r) => setTimeout(r, 500));
    this.musterRollStore[eventId] = JSON.parse(JSON.stringify(items));

    const presentCount = items.filter((i) => i.status === 'present').length;
    const absentCount = items.filter((i) => i.status === 'absent').length;

    return {
      success: true,
      eventId,
      markedCount: items.filter((i) => i.status !== 'not_marked').length,
      presentCount,
      absentCount,
      timestamp: new Date().toISOString(),
      isMockResponse: true,
    };
  }

  async getOfflineDrafts(): Promise<OfflineRegistrationDraft[]> {
    await new Promise((r) => setTimeout(r, 100));
    return JSON.parse(JSON.stringify(this.offlineDrafts));
  }

  async saveOfflineDraft(draft: {
    eventId: string;
    eventTitle: string;
    studentIds: string[];
    contingentLeaderName: string;
    emergencyContactPhone: string;
  }): Promise<OfflineRegistrationDraft> {
    await new Promise((r) => setTimeout(r, 150));
    const newDraft: OfflineRegistrationDraft = {
      id: `draft_${Date.now()}`,
      eventId: draft.eventId,
      eventTitle: draft.eventTitle,
      createdAt: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }) + ', ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      studentIds: draft.studentIds,
      contingentLeaderName: draft.contingentLeaderName,
      emergencyContactPhone: draft.emergencyContactPhone,
      syncStatus: 'draft',
    };
    this.offlineDrafts.unshift(newDraft);
    return newDraft;
  }

  async syncOfflineDraft(draftId: string): Promise<CampRegistrationResult> {
    await new Promise((r) => setTimeout(r, 600));
    const draft = this.offlineDrafts.find((d) => d.id === draftId);
    if (!draft) throw new Error('Offline draft not found.');

    draft.syncStatus = 'pending_sync';
    draft.lastSyncAttempt = new Date().toISOString();

    const res = await this.registerParticipants({
      eventId: draft.eventId,
      eventTitle: draft.eventTitle,
      contingentLeaderName: draft.contingentLeaderName,
      emergencyContactPhone: draft.emergencyContactPhone,
      selectedStudentIds: draft.studentIds,
      parentConsentConfirmed: true,
      medicalVerified: true,
      isMockPayload: true,
    });

    draft.syncStatus = 'synced';
    return res;
  }

  async discardOfflineDraft(draftId: string): Promise<boolean> {
    await new Promise((r) => setTimeout(r, 100));
    const idx = this.offlineDrafts.findIndex((d) => d.id === draftId);
    if (idx !== -1) {
      this.offlineDrafts.splice(idx, 1);
      return true;
    }
    return false;
  }
}

export const eventService: IEventService = new MockEventService();
