import {
  CertificateCategory,
  CertificateItem,
  DigitalIdentityCard,
} from './types';

export interface ICertificateService {
  getDigitalIdCard(memberId?: string): Promise<DigitalIdentityCard>;
  getAvailableIdentities(): Promise<
    { id: string; name: string; role: string; memberId: string }[]
  >;
  getCertificates(filter?: {
    category?: CertificateCategory | 'all';
    searchQuery?: string;
    recipientMemberId?: string;
  }): Promise<CertificateItem[]>;
  getCertificateById(id: string): Promise<CertificateItem | undefined>;
  verifyCertificateToken(
    token: string
  ): Promise<{ valid: boolean; message: string; timestamp: string }>;
}

class MockCertificateService implements ICertificateService {
  private identityCards: Record<string, DigitalIdentityCard> = {
    // Current Logged In Scout Master (Leader Warrant ID)
    'HSGA-TG-SM-2024-089': {
      id: 'id_card_sm_014',
      memberId: 'HSGA-TG-SM-2024-089',
      fullName: 'Rajesh Varma',
      classification: 'Scout Master',
      roleDisplay: 'Scout Master (HWB)',
      unitName: '14th East Hyderabad Scout Troop',
      schoolName: 'Govt Model High School, Amberpet',
      districtName: 'Hyderabad District',
      stateBranch: 'Telangana State Branch',
      currentRank: 'hwb',
      currentRankDisplay: 'Himalayan Wood Badge',
      membershipStatus: 'active',
      statusDisplay: 'Active Warrant Holder',
      validFrom: '01 Jan 2024',
      validUntil: '31 Dec 2026',
      bloodGroup: 'O+ve',
      emergencyContact: '+91 98490 12345',
      verificationToken: 'HSGA-SEC-ID-SM-089-2026-X94B',
      verificationUrl: 'https://verify.telangana.hsga.org.in/id/HSGA-TG-SM-2024-089',
      verificationStatus: 'verified',
      isMock: true,
    },
    // Scout 1: Aarav Sharma
    'HSGA-TG-SC-2025-0101': {
      id: 'id_card_sc_101',
      memberId: 'HSGA-TG-SC-2025-0101',
      fullName: 'Aarav Sharma',
      classification: 'Scout',
      roleDisplay: 'Senior Patrol Leader',
      unitName: '14th East Hyderabad Scout Troop (Patrol Cheetah)',
      schoolName: 'Govt Model High School, Amberpet',
      districtName: 'Hyderabad District',
      stateBranch: 'Telangana State Branch',
      currentRank: 'dwitiya_sopan',
      currentRankDisplay: 'Dwitiya Sopan',
      membershipStatus: 'active',
      statusDisplay: 'Active Scout Member',
      validFrom: '01 Jul 2025',
      validUntil: '30 Jun 2027',
      bloodGroup: 'B+ve',
      emergencyContact: '+91 98491 55667',
      verificationToken: 'HSGA-SEC-ID-SC-101-2026-A12C',
      verificationUrl: 'https://verify.telangana.hsga.org.in/id/HSGA-TG-SC-2025-0101',
      verificationStatus: 'verified',
      isMock: true,
    },
    // Scout 2: Vikram Reddy
    'HSGA-TG-SC-2025-0102': {
      id: 'id_card_sc_102',
      memberId: 'HSGA-TG-SC-2025-0102',
      fullName: 'Vikram Reddy',
      classification: 'Scout',
      roleDisplay: 'Patrol Leader',
      unitName: '14th East Hyderabad Scout Troop (Patrol Cheetah)',
      schoolName: 'Govt Model High School, Amberpet',
      districtName: 'Hyderabad District',
      stateBranch: 'Telangana State Branch',
      currentRank: 'tritiya_sopan',
      currentRankDisplay: 'Tritiya Sopan',
      membershipStatus: 'active',
      statusDisplay: 'Active Scout Member',
      validFrom: '01 Jul 2025',
      validUntil: '30 Jun 2027',
      bloodGroup: 'A+ve',
      emergencyContact: '+91 98492 66778',
      verificationToken: 'HSGA-SEC-ID-SC-102-2026-D44E',
      verificationUrl: 'https://verify.telangana.hsga.org.in/id/HSGA-TG-SC-2025-0102',
      verificationStatus: 'verified',
      isMock: true,
    },
    // Guide: Kavya Sree
    'HSGA-TG-GD-2025-0201': {
      id: 'id_card_gd_201',
      memberId: 'HSGA-TG-GD-2025-0201',
      fullName: 'Kavya Sree',
      classification: 'Guide',
      roleDisplay: 'Patrol Second (Falcon)',
      unitName: '14th East Hyderabad Guide Company',
      schoolName: 'Govt Model High School, Amberpet',
      districtName: 'Hyderabad District',
      stateBranch: 'Telangana State Branch',
      currentRank: 'pratham_sopan',
      currentRankDisplay: 'Pratham Sopan',
      membershipStatus: 'active',
      statusDisplay: 'Active Guide Member',
      validFrom: '01 Jul 2025',
      validUntil: '30 Jun 2027',
      bloodGroup: 'AB+ve',
      emergencyContact: '+91 98493 77889',
      verificationToken: 'HSGA-SEC-ID-GD-201-2026-F89G',
      verificationUrl: 'https://verify.telangana.hsga.org.in/id/HSGA-TG-GD-2025-0201',
      verificationStatus: 'verified',
      isMock: true,
    },
    // Incomplete / Pending Identity for Error/Unavailable boundary testing
    'HSGA-TG-SC-2026-PENDING': {
      id: 'id_card_sc_pending',
      memberId: 'HSGA-TG-SC-2026-PENDING',
      fullName: 'Srikanth V.',
      classification: 'Scout',
      roleDisplay: 'Recruit Candidate',
      unitName: '14th East Hyderabad Scout Troop',
      schoolName: 'Govt Model High School, Amberpet',
      districtName: 'Hyderabad District',
      stateBranch: 'Telangana State Branch',
      currentRank: 'unverified',
      currentRankDisplay: 'Unverified Pravesh Candidate',
      membershipStatus: 'unverified',
      statusDisplay: 'Registration Pending HQ Approval',
      validFrom: 'Unconfirmed',
      validUntil: 'Unconfirmed',
      bloodGroup: undefined,
      emergencyContact: undefined,
      verificationToken: 'PENDING-HQ-ISSUANCE',
      verificationUrl: 'https://verify.telangana.hsga.org.in/pending',
      verificationStatus: 'pending_verification',
      isIncompleteProfile: true,
      isMock: true,
    },
  };

  private certificates: CertificateItem[] = [
    {
      id: 'cert_adv_01',
      certNumber: 'HSGA-TG-CERT-2026-09412',
      title: 'Dwitiya Sopan Official Proficiency Certificate',
      category: 'advancement',
      categoryDisplay: 'Advancement Stage',
      recipientName: 'Aarav Sharma',
      recipientMemberId: 'HSGA-TG-SC-2025-0101',
      recipientSection: 'Scout',
      awardingAuthority: 'Telangana State Branch Examination Board',
      issueDate: '15 Sep 2026',
      relatedEntityTitle: 'Dwitiya Sopan Stage',
      relatedEntityType: 'syllabus_stage',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CERT-2026-09412',
      verificationHash: 'SHA256:7B9A2F8D41C0E634A9E218F5B83742D8E31',
      signatoryName: 'Dr. K. Srinivas Rao, IAS (Retd.)',
      signatoryDesignation: 'State Chief Commissioner, HSGA Telangana',
      description:
        'Awarded upon rigorous completion and board assessment of all Dwitiya Sopan standards including pioneering field craft, signalling, and patrol leadership.',
      criteriaMetSummary: [
        'Demonstrated 12-point pioneering knotting and sheer lashing in camp',
        'Completed 8 km patrol hike with route sketch, compass navigation, and field log',
        'Proficiency verified in estimation, semaphore signalling, and fire safety',
        'Physical endurance and health standards attested by Scout Master',
      ],
      isMock: true,
    },
    {
      id: 'cert_badge_01',
      certNumber: 'HSGA-TG-CERT-2026-08845',
      title: 'First Aid Proficiency Badge Certificate',
      category: 'badge',
      categoryDisplay: 'Proficiency Badge',
      recipientName: 'Vikram Reddy',
      recipientMemberId: 'HSGA-TG-SC-2025-0102',
      recipientSection: 'Scout',
      awardingAuthority: 'District Testing Board, Hyderabad',
      issueDate: '22 Aug 2026',
      relatedEntityTitle: 'First Aid Badge',
      relatedEntityType: 'badge',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CERT-2026-08845',
      verificationHash: 'SHA256:A41D9C88E23B701F6E294A1520F3B910A42',
      signatoryName: 'Capt. Ramesh Chary',
      signatoryDesignation: 'District Commissioner & Testing Board Chairman',
      description:
        'Issued for high merit in casualty handling, shock management, CPR execution, and improvised stretcher transport.',
      criteriaMetSummary: [
        'Practical demonstration of CPR and artificial respiration on adult manikin',
        'Correct application of roller bandages, arm slings, and splints for fractures',
        'Demonstrated two-person emergency carry over 100-meter course',
      ],
      isMock: true,
    },
    {
      id: 'cert_adv_02',
      certNumber: 'HSGA-TG-CERT-2026-10103',
      title: 'Pratham Sopan Completion Certificate',
      category: 'advancement',
      categoryDisplay: 'Advancement Stage',
      recipientName: 'Kavya Sree',
      recipientMemberId: 'HSGA-TG-GD-2025-0201',
      recipientSection: 'Guide',
      awardingAuthority: '14th East Hyderabad Guide Company & District Board',
      issueDate: '01 Jul 2026',
      relatedEntityTitle: 'Pratham Sopan Stage',
      relatedEntityType: 'syllabus_stage',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CERT-2026-10103',
      verificationHash: 'SHA256:91C3E8A42F0B71E56B98D20349A1F2877DE',
      signatoryName: 'Sunita Devi',
      signatoryDesignation: 'Guide Captain & District Leader Examiner',
      description:
        'Certified completion of foundation guide disciplines, Promise and Law assimilation, flag protocols, and patrol duties.',
      criteriaMetSummary: [
        'Understanding and daily practice of Guide Law and Promise',
        'Mastery of reef knot, sheet bend, clove hitch, and sheepshank',
        'Smartness in uniform, company drill, and state flag ceremonial code',
      ],
      isMock: true,
    },
    {
      id: 'cert_camp_01',
      certNumber: 'HSGA-TG-CAMP-2026-00418',
      title: 'Telangana State Scout Rally & Camporee Participation',
      category: 'camp',
      categoryDisplay: 'Camp & Expedition',
      recipientName: 'Aarav Sharma',
      recipientMemberId: 'HSGA-TG-SC-2025-0101',
      recipientSection: 'Scout',
      awardingAuthority: 'State Training Headquarters, Vikarabad Camp Directorate',
      issueDate: '01 Nov 2026',
      relatedEntityTitle: 'Telangana State Scout Rally 2026',
      relatedEntityType: 'camp',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CAMP-2026-00418',
      verificationHash: 'SHA256:5E8B1A990D2C43F12A7690184E33B05C721',
      signatoryName: 'M. Narayana Swamy',
      signatoryDesignation: 'State Training Commissioner (Scouts)',
      description:
        'Certified 5-day residential wilderness camp participation at Ananthagiri Hills Campsite, demonstrating outdoor campcraft and patrol discipline.',
      criteriaMetSummary: [
        '5-day outdoor tentage erection and campsite hygiene maintenance',
        'Night navigation patrol challenge completed in Ananthagiri forest reserve',
        'Active participation in state camp fire ceremonies and cultural presentations',
      ],
      isMock: true,
    },
    {
      id: 'cert_warrant_01',
      certNumber: 'HSGA-TG-WAR-2024-0089',
      title: 'Scout Master Warrant of Appointment',
      category: 'warrant',
      categoryDisplay: 'Leader Warrant Card',
      recipientName: 'Rajesh Varma',
      recipientMemberId: 'HSGA-TG-SM-2024-089',
      recipientSection: 'Scout Master',
      awardingAuthority: 'State Executive Committee, HSGA Telangana State Branch',
      issueDate: '12 Jan 2024',
      expiryDate: '31 Dec 2026',
      relatedEntityTitle: 'Himalayan Wood Badge Appointment',
      relatedEntityType: 'warrant',
      status: 'issued',
      statusDisplay: 'Active Warrant Holder',
      verificationUrl: 'https://verify.telangana.hsga.org.in/warrant/HSGA-TG-WAR-2024-0089',
      verificationHash: 'SHA256:88F2A109E34B51C90D87E234A51992C3D5A',
      signatoryName: 'Dr. K. Srinivas Rao, IAS (Retd.)',
      signatoryDesignation: 'State Chief Commissioner',
      description:
        'Official warrant granted under Section 14 of the HSGA Telangana State Constitution authorizing leader charge over 14th East Hyderabad Scout Troop.',
      criteriaMetSummary: [
        'Himalayan Wood Badge (HWB) course completion and thesis defense',
        'Verified child safeguarding and leadership fitness clearance',
        'Formal appointment endorsed by District Commissioner Hyderabad',
      ],
      isMock: true,
    },
    {
      id: 'cert_badge_02',
      certNumber: 'HSGA-TG-CERT-2026-09204',
      title: 'Camp Craft Proficiency Badge Certificate',
      category: 'badge',
      categoryDisplay: 'Proficiency Badge',
      recipientName: 'Aarav Sharma',
      recipientMemberId: 'HSGA-TG-SC-2025-0101',
      recipientSection: 'Scout',
      awardingAuthority: 'District Testing Board, Hyderabad',
      issueDate: '10 Sep 2026',
      relatedEntityTitle: 'Camp Craft Badge',
      relatedEntityType: 'badge',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CERT-2026-09204',
      verificationHash: 'SHA256:119A88DF22C39B70E543A8810D5921E94C2',
      signatoryName: 'Capt. Ramesh Chary',
      signatoryDesignation: 'District Commissioner & Testing Board Chairman',
      description:
        'Awarded for demonstrated skill in camp gadgets construction, outdoor kitchen setup, and tent pitching.',
      criteriaMetSummary: [
        'Pitched and trenched a patrol ridge tent within 15 minutes',
        'Constructed camp kitchen rack and refuse pit using natural cordage',
        'Demonstrated axe and knife safety protocols under wet field conditions',
      ],
      isMock: true,
    },
    {
      id: 'cert_adv_03',
      certNumber: 'HSGA-TG-CERT-2026-11002',
      title: 'Tritiya Sopan Stage Achievement Certificate',
      category: 'advancement',
      categoryDisplay: 'Advancement Stage',
      recipientName: 'Vikram Reddy',
      recipientMemberId: 'HSGA-TG-SC-2025-0102',
      recipientSection: 'Scout',
      awardingAuthority: 'Telangana State Branch Examination Board',
      issueDate: '05 Oct 2026',
      relatedEntityTitle: 'Tritiya Sopan Stage',
      relatedEntityType: 'syllabus_stage',
      status: 'issued',
      statusDisplay: 'Officially Issued & Ledger Stamped',
      verificationUrl: 'https://verify.telangana.hsga.org.in/cert/HSGA-TG-CERT-2026-11002',
      verificationHash: 'SHA256:33F17A092DC5E814B60A9117D293B884EA1',
      signatoryName: 'Dr. K. Srinivas Rao, IAS (Retd.)',
      signatoryDesignation: 'State Chief Commissioner, HSGA Telangana',
      description:
        'Awarded for leadership in advanced campcraft, mapping, pioneering projects, and patrol administration.',
      criteriaMetSummary: [
        'Constructed an aerial runway / rope bridge with patrol members',
        'Produced scaled contour map of 1 square kilometer campsite',
        'Organised community service drive with at least 24 recorded service hours',
      ],
      isMock: true,
    },
  ];

  async getDigitalIdCard(memberId?: string): Promise<DigitalIdentityCard> {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const targetId = memberId || 'HSGA-TG-SM-2024-089';
    const card = this.identityCards[targetId];
    if (!card) {
      // Fallback to default user
      return { ...this.identityCards['HSGA-TG-SM-2024-089'] };
    }
    return { ...card };
  }

  async getAvailableIdentities(): Promise<
    { id: string; name: string; role: string; memberId: string }[]
  > {
    return Promise.resolve([
      {
        id: 'usr_tel_sm_014',
        name: 'Rajesh Varma (You)',
        role: 'Scout Master (Leader Warrant)',
        memberId: 'HSGA-TG-SM-2024-089',
      },
      {
        id: 'std_001',
        name: 'Aarav Sharma',
        role: 'Scout (Dwitiya Sopan)',
        memberId: 'HSGA-TG-SC-2025-0101',
      },
      {
        id: 'std_002',
        name: 'Vikram Reddy',
        role: 'Scout (Tritiya Sopan)',
        memberId: 'HSGA-TG-SC-2025-0102',
      },
      {
        id: 'std_003',
        name: 'Kavya Sree',
        role: 'Guide (Pratham Sopan)',
        memberId: 'HSGA-TG-GD-2025-0201',
      },
      {
        id: 'std_pending',
        name: 'Srikanth V. (Incomplete Profile)',
        role: 'Recruit (Pending Approval)',
        memberId: 'HSGA-TG-SC-2026-PENDING',
      },
    ]);
  }

  async getCertificates(filter?: {
    category?: CertificateCategory | 'all';
    searchQuery?: string;
    recipientMemberId?: string;
  }): Promise<CertificateItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 250));
    let items = [...this.certificates];

    if (filter?.recipientMemberId) {
      items = items.filter((c) => c.recipientMemberId === filter.recipientMemberId);
    }

    if (filter?.category && filter.category !== 'all') {
      items = items.filter((c) => c.category === filter.category);
    }

    if (filter?.searchQuery && filter.searchQuery.trim().length > 0) {
      const q = filter.searchQuery.toLowerCase().trim();
      items = items.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.certNumber.toLowerCase().includes(q) ||
          c.recipientName.toLowerCase().includes(q) ||
          c.awardingAuthority.toLowerCase().includes(q) ||
          (c.relatedEntityTitle && c.relatedEntityTitle.toLowerCase().includes(q))
      );
    }

    return items;
  }

  async getCertificateById(id: string): Promise<CertificateItem | undefined> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const cert = this.certificates.find((c) => c.id === id);
    return cert ? { ...cert } : undefined;
  }

  async verifyCertificateToken(
    token: string
  ): Promise<{ valid: boolean; message: string; timestamp: string }> {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return {
      valid: true,
      message:
        'Cryptographic hash signature verified against HSGA State Headquarters ledger (Simulated Demonstration Response).',
      timestamp: new Date().toISOString(),
    };
  }
}

export const certificateService: ICertificateService = new MockCertificateService();
