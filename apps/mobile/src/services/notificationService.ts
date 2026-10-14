import {
  NotificationCategory,
  NotificationItem,
  NotificationPriority,
} from './types';

export type NotificationStatusFilter = 'all' | 'unread' | 'read';
export type NotificationCategoryFilter = 'all' | NotificationCategory;

export interface NotificationFilter {
  status?: NotificationStatusFilter;
  category?: NotificationCategoryFilter;
  searchQuery?: string;
}

export interface INotificationService {
  getNotifications(filter?: NotificationFilter): Promise<NotificationItem[]>;
  getNotificationById(id: string): Promise<NotificationItem | undefined>;
  getUnreadCount(): Promise<number>;
  markAsRead(id: string): Promise<boolean>;
  markAllAsRead(): Promise<boolean>;
}

class MockNotificationService implements INotificationService {
  private notifications: NotificationItem[] = [
    {
      id: 'notif_001',
      title: 'State Headquarters Directive: State Camporee 2026',
      message:
        'Unit nominations for the Ananthagiri Hills Camporee must be finalised by 20 October.',
      timestampDisplay: '10 mins ago',
      unread: true,
      category: 'circular',
      categoryDisplay: 'Official Circular',
      priority: 'urgent',
      circularRef: 'HSGA/TSB/CIR-2026/048',
      issuingAuthority:
        'Hindustan Scouts & Guides Association, State Headquarters, Hyderabad',
      fullAnnouncementText:
        'In pursuance of the Annual State Training Calendar, the Telangana State Scout Rally & Camporee 2026 will be held at Ananthagiri Hills Campsite, Vikarabad from 28 October to 01 November 2026. All Scout Masters and Guide Captains must ensure that contingent rosters, physical fitness certificates, and parent consent endorsements are uploaded before the cutoff date. Unit quotas are strictly capped at 24 scouts per troop.',
      publishedDate: '12 Oct 2026',
      effectiveDate: '28 Oct 2026',
      deadlineDate: '20 Oct 2026',
      hasAttachment: true,
      attachmentName: 'HSGA_Camporee_Directive_2026_048.pdf',
      relatedReference: {
        type: 'event',
        id: 'camp_tg_2026_01',
        route: '/camps-events',
        label: 'View Camp Details',
      },
      isMock: true,
    },
    {
      id: 'notif_002',
      title: 'Proficiency Badge Assessment Submitted: Patrol Cheetah',
      message:
        '3 Scouts submitted evidence for First Aid proficiency badge assessment.',
      timestampDisplay: '2 hours ago',
      unread: true,
      category: 'assessment',
      categoryDisplay: 'Badge Assessment',
      priority: 'important',
      issuingAuthority: 'District Testing Board, Hyderabad',
      fullAnnouncementText:
        'Scouts from Patrol Cheetah (Aarav Sharma, Vikram Reddy, Mohammed Zeeshan) have recorded practical evidence for the First Aid proficiency badge. Evidence includes CPR manikin simulation logs and emergency triangular bandaging demonstrations. As Scout Master, review requirements and forward recommendations to the Testing Board Chairman.',
      publishedDate: '13 Oct 2026',
      relatedReference: {
        type: 'assessment',
        id: 'asm_cheetah_001',
        route: '/badge-assessment',
        label: 'Open Assessment Queue',
      },
      isMock: true,
    },
    {
      id: 'notif_003',
      title: 'Dwitiya Sopan Official Proficiency Certificate Conferred',
      message:
        'State Examination Board approved Dwitiya Sopan credential for Aarav Sharma.',
      timestampDisplay: '5 hours ago',
      unread: true,
      category: 'certificate',
      categoryDisplay: 'Certificate & Merit',
      priority: 'normal',
      circularRef: 'HSGA-TG-CERT-2026-09412',
      issuingAuthority: 'Telangana State Branch Examination Board',
      fullAnnouncementText:
        'The State Examination Board has formally conferred the Dwitiya Sopan Proficiency Certificate (Ref: HSGA-TG-CERT-2026-09412) to Scout Aarav Sharma upon successful verification of pioneering, signalling, and 8 km patrol hike standards. The certificate has been cryptographically ledger-stamped and is now available in the scout Digital ID wallet.',
      publishedDate: '13 Oct 2026',
      relatedReference: {
        type: 'certificate',
        id: 'cert_adv_01',
        route: '/certificates?certId=cert_adv_01&tab=wallet',
        label: 'View in Certificate Wallet',
      },
      isMock: true,
    },
    {
      id: 'notif_004',
      title: 'Troop Geofence Perimeter Refreshed: Amberpet Campus',
      message:
        'Amberpet Campus geofence perimeter updated by District Commissioner (Radius: 150m).',
      timestampDisplay: 'Yesterday',
      unread: false,
      category: 'attendance',
      categoryDisplay: 'Troop Attendance',
      priority: 'normal',
      issuingAuthority: 'District Commissioner Office, Hyderabad',
      fullAnnouncementText:
        'The official geofence perimeter for Govt Model High School, Amberpet (14th East Hyderabad Scout Troop) has been recalibrated to coordinates 17.387140° N, 78.520420° E with an authorized radius of 150 meters. Leaders are reminded that biometric/location-assisted parade marking requires active GPS reception within this perimeter.',
      publishedDate: '12 Oct 2026',
      relatedReference: {
        type: 'attendance',
        route: '/(tabs)/attendance',
        label: 'View Attendance Session',
      },
      isMock: true,
    },
    {
      id: 'notif_005',
      title: 'Scout Master Warrant Renewal Directive',
      message:
        'Annual validation for Himalayan Wood Badge (HWB) leader warrants scheduled for November.',
      timestampDisplay: '2 days ago',
      unread: false,
      category: 'administrative',
      categoryDisplay: 'Administrative Notice',
      priority: 'important',
      circularRef: 'HSGA/TSB/CIR-2026/012',
      issuingAuthority: 'State Executive Committee, HSGA Telangana',
      fullAnnouncementText:
        'All warranted Scout Masters and Guide Captains holding Himalayan Wood Badge or Advanced Leader credentials must ensure their Troop census reports and child safeguarding attestations are countersigned by their School Principal prior to the 30 November annual renewal cutoff.',
      publishedDate: '11 Oct 2026',
      deadlineDate: '30 Nov 2026',
      hasAttachment: true,
      attachmentName: 'Warrant_Renewal_Protocol_2026.pdf',
      relatedReference: {
        type: 'certificate',
        route: '/certificates?tab=id_card',
        label: 'Inspect Leader Warrant',
      },
      isMock: true,
    },
    {
      id: 'notif_006',
      title: 'Uniform & Parade Inspection Protocol 2026',
      message:
        'Guidance note on scarf placement, district badges, and flag ceremonial protocol.',
      timestampDisplay: '3 days ago',
      unread: false,
      category: 'circular',
      categoryDisplay: 'Official Circular',
      priority: 'normal',
      circularRef: 'HSGA/TSB/CIR-2026/055',
      issuingAuthority: 'State Training Commissioner (Scouts)',
      fullAnnouncementText:
        'State Headquarters guidance note emphasizing strict compliance with Chapter IV of the HSGA Rules regarding troop inspection. Troop neckerchiefs must bear official state trim, and scouts participating in district parades must display verified proficiency badge sash placement.',
      publishedDate: '10 Oct 2026',
      isMock: true,
    },
    {
      id: 'notif_007',
      title: 'Unit Attendance Benchmark: 94.2% Monthly Average',
      message:
        '14th East Hyderabad Troop exceeded state attendance threshold for September.',
      timestampDisplay: '5 days ago',
      unread: false,
      category: 'attendance',
      categoryDisplay: 'Troop Attendance',
      priority: 'normal',
      issuingAuthority: 'State Operations Monitoring Cell',
      fullAnnouncementText:
        'Congratulations to the leaders and patrol leaders of 14th East Hyderabad Scout Troop. Average monthly attendance reached 94.2% across Patrols Cheetah, Falcon, and Tiger. Maintain parade logs diligently to retain eligibility for the Governor’s Banner competition.',
      publishedDate: '08 Oct 2026',
      relatedReference: {
        type: 'attendance',
        route: '/(tabs)/attendance',
        label: 'View Troop Attendance',
      },
      isMock: true,
    },
  ];

  async getNotifications(filter?: NotificationFilter): Promise<NotificationItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    let items = [...this.notifications];

    // Status filter
    if (filter?.status === 'unread') {
      items = items.filter((n) => n.unread);
    } else if (filter?.status === 'read') {
      items = items.filter((n) => !n.unread);
    }

    // Category filter
    if (filter?.category && filter.category !== 'all') {
      items = items.filter((n) => n.category === filter.category);
    }

    // Search query
    if (filter?.searchQuery && filter.searchQuery.trim().length > 0) {
      const q = filter.searchQuery.toLowerCase().trim();
      items = items.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q) ||
          (n.circularRef && n.circularRef.toLowerCase().includes(q)) ||
          (n.issuingAuthority && n.issuingAuthority.toLowerCase().includes(q))
      );
    }

    return items;
  }

  async getNotificationById(id: string): Promise<NotificationItem | undefined> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const item = this.notifications.find((n) => n.id === id);
    return item ? { ...item } : undefined;
  }

  async getUnreadCount(): Promise<number> {
    return Promise.resolve(this.notifications.filter((n) => n.unread).length);
  }

  async markAsRead(id: string): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const target = this.notifications.find((n) => n.id === id);
    if (target) {
      target.unread = false;
      return true;
    }
    return false;
  }

  async markAllAsRead(): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 250));
    this.notifications.forEach((n) => {
      n.unread = false;
    });
    return true;
  }
}

export const notificationService: INotificationService = new MockNotificationService();
