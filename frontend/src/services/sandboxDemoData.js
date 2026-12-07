// Explicitly labeled Sandbox Inspection Dataset used ONLY when the user opts into
// previewing the UI layout while the Rust backend is disconnected.
export const SANDBOX_CASE = {
  id: '00000000-0000-4000-8000-000000000101',
  title: 'Impersonated Internship Onboarding & Registration Fee',
  description:
    'Sandbox demonstration case illustrating how TRUSTGAP correlates an SMS recruitment lure, a lookalike onboarding portal, and an upfront UPI payment request.',
  status: 'requires_review',
  overall_risk_level: 'high',
  overall_risk_score: 76.4,
  confidence_level: 0.86,
  tags: ['recruitment-lure', 'brand-impersonation', 'upfront-fee'],
  created_at: '2026-12-07T04:15:00Z',
  updated_at: '2026-12-07T04:22:00Z',
  risk_summary: {
    overall_risk_level: 'high',
    overall_risk_score: 76.4,
    confidence_level: 0.86,
    explanation:
      'Overall risk is high (76.4/100) with 86% analytical confidence. Multiple deterministic rules and shared indicator links connect the initial SMS lure to an advance-fee payment URI.',
    categories: [
      {
        category: 'Technical Reputation',
        score: 45,
        weight: 0.25,
        status: 'moderate',
        explanation: 'Google Safe Browsing unavailable in sandbox; RDAP and DNS checks completed.',
      },
      {
        category: 'Domain & Infrastructure',
        score: 75,
        weight: 0.2,
        status: 'high',
        explanation: 'Domain registered 9 days ago with multi-label brand-lookalike subdomain.',
      },
      {
        category: 'Message Manipulation',
        score: 82,
        weight: 0.2,
        status: 'critical',
        explanation: 'Detected urgency pressure, fake internship lure, and upfront registration fee.',
      },
      {
        category: 'Identity Impersonation',
        score: 70,
        weight: 0.15,
        status: 'high',
        explanation: 'Observed brand reference without matching official corporate domain.',
      },
      {
        category: 'Financial Solicitation',
        score: 90,
        weight: 0.1,
        status: 'critical',
        explanation: 'Direct UPI payment URI extracted from QR artifact.',
      },
      {
        category: 'Evidence Correlation',
        score: 68,
        weight: 0.1,
        status: 'high',
        explanation: '6 verified and 2 inferred edges connect 3 separate evidence submissions.',
      },
    ],
    positive_indicators: ['Transport TLS certificate chain present (encryption only, not trust).'],
    negative_indicators: [
      'Newly registered domain detected via RDAP (9 days old).',
      'Evidence contains direct payment URIs and advance-fee requests.',
    ],
    missing_evidence: [
      'External reputation provider checks unavailable in offline sandbox.',
    ],
  },
};

export const SANDBOX_EVIDENCE = [
  {
    id: 'ev-sms-1',
    evidence_type: 'message',
    source_label: 'WhatsApp HR Recruiter Message',
    raw_content:
      'Urgent: Your internship offer is shortlisted. Complete verification at https://careers-portal-onboarding.example/apply within 24 hours.',
    provenance: 'user_provided',
    created_at: '2026-12-07T04:15:12Z',
  },
  {
    id: 'ev-url-2',
    evidence_type: 'url',
    source_label: 'careers-portal-onboarding.example',
    raw_content: 'https://careers-portal-onboarding.example/apply',
    provenance: 'user_provided',
    created_at: '2026-12-07T04:17:40Z',
  },
  {
    id: 'ev-qr-3',
    evidence_type: 'qr_code',
    source_label: 'Registration Deposit QR Screenshot',
    raw_content: 'upi://pay?pa=onboarding-desk@bank&am=1500',
    provenance: 'user_provided',
    created_at: '2026-12-07T04:20:05Z',
  },
];

export const SANDBOX_GRAPH = {
  investigation_id: SANDBOX_CASE.id,
  nodes: [
    {
      id: 'ev-sms-1',
      node_type: 'message',
      label: 'WhatsApp HR Message',
      severity: 'high',
      is_verified: true,
    },
    {
      id: 'ind-url-1',
      node_type: 'url',
      label: 'https://careers-portal-onboarding.example/apply',
      severity: 'high',
      is_verified: true,
    },
    {
      id: 'ind-dom-1',
      node_type: 'domain',
      label: 'careers-portal-onboarding.example',
      severity: 'high',
      is_verified: true,
    },
    {
      id: 'ind-brand-1',
      node_type: 'brand',
      label: 'Impersonated Enterprise HR',
      severity: 'moderate',
      is_verified: false,
    },
    {
      id: 'ev-qr-3',
      node_type: 'qr_code',
      label: 'Deposit QR Screenshot',
      severity: 'high',
      is_verified: true,
    },
    {
      id: 'ind-pay-1',
      node_type: 'payment_uri',
      label: 'upi://pay?pa=onboarding-desk@bank',
      severity: 'critical',
      is_verified: true,
    },
  ],
  edges: [
    {
      id: 'e1',
      source_id: 'ev-sms-1',
      target_id: 'ind-url-1',
      relationship_type: 'CONTAINS_LINK',
      is_inferred: false,
      confidence: 0.98,
      rationale: 'URL extracted directly from WhatsApp recruitment message.',
    },
    {
      id: 'e2',
      source_id: 'ind-url-1',
      target_id: 'ind-dom-1',
      relationship_type: 'SHARES_DOMAIN',
      is_inferred: false,
      confidence: 0.99,
      rationale: 'Submitted URL resolves under domain careers-portal-onboarding.example.',
    },
    {
      id: 'e3',
      source_id: 'ind-dom-1',
      target_id: 'ind-brand-1',
      relationship_type: 'IMPERSONATES',
      is_inferred: true,
      confidence: 0.76,
      rationale: 'Domain structure and message wording mimic corporate HR onboarding (inferred).',
    },
    {
      id: 'e4',
      source_id: 'ind-url-1',
      target_id: 'ev-qr-3',
      relationship_type: 'POSSIBLY_CONNECTED_TO',
      is_inferred: true,
      confidence: 0.72,
      rationale: 'Portal instructs applicant to scan the submitted QR deposit screenshot.',
    },
    {
      id: 'e5',
      source_id: 'ev-qr-3',
      target_id: 'ind-pay-1',
      relationship_type: 'REQUESTS_PAYMENT',
      is_inferred: false,
      confidence: 0.98,
      rationale: 'QR matrix decoded directly to UPI payment URI.',
    },
  ],
  reconstructed_sequences: [
    ['WhatsApp HR Message', 'CONTAINS_LINK (verified, 98%)', 'https://careers-portal-onboarding.example/apply'],
    ['careers-portal-onboarding.example', 'IMPERSONATES (inferred, 76%)', 'Impersonated Enterprise HR'],
    ['Deposit QR Screenshot', 'REQUESTS_PAYMENT (verified, 98%)', 'upi://pay?pa=onboarding-desk@bank'],
  ],
};

export const SANDBOX_TIMELINE = [
  {
    id: 'tl-1',
    event_type: 'case_created',
    title: 'Investigation Opened',
    description: 'Initial social-engineering triage case opened.',
    provenance: 'user_provided',
    occurred_at: '2026-12-07T04:15:00Z',
  },
  {
    id: 'tl-2',
    event_type: 'evidence_added',
    title: 'WhatsApp Message & URL Correlated',
    description: 'Extracted lookalike onboarding URL and 9-day domain age signal.',
    provenance: 'verified',
    occurred_at: '2026-12-07T04:18:10Z',
  },
  {
    id: 'tl-3',
    event_type: 'analysis_completed',
    title: 'Attack Chain Reconstructed',
    description: 'Connected recruitment lure, lookalike domain, and UPI deposit URI.',
    provenance: 'inferred',
    occurred_at: '2026-12-07T04:22:00Z',
  },
];
