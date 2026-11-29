import { marketingGroups } from './definitions.js'

const clientNote = 'Client supplies business facts, brand assets and account access. Final scope is confirmed after consultation.'

function monthly(id, name, inclusions, scope) {
  return { id, name, prices: { PHP: 0, USD: 0 }, inclusions, scope, summaryNote: clientNote, delivery: '', visible: true }
}

function project(id, name, inclusions, scope, summaryNote = clientNote) {
  return { id, name, prices: null, inclusions, scope, summaryNote, delivery: 'To Be Agreed', visible: true }
}

// These are initial editorial drafts, never a public fallback. All monthly prices
// deliberately remain unset (0); admins must review the suggested scope and publish.
const plansByGroup = {
  'monthly-social-media': [
    monthly('starter', 'Starter', [
      '6 static posts', 'Facebook management', 'Captions, content calendar & scheduling', 'Basic monthly report',
    ], '1 platform. No reels, ads or inbox management.'),
    monthly('advanced', 'Advanced', [
      '12 static posts per month', 'Management of up to 2 agreed social platforms',
      'Captions, monthly content calendar & scheduling', 'Monthly performance report and recommendations',
    ], 'Client provides approved brand assets and timely feedback. Video production, paid ads and daily inbox management are quoted separately.'),
    monthly('pro', 'Pro', [
      '20 static posts per month', 'Management of up to 3 agreed social platforms',
      'Campaign themes, captions & scheduling', 'Monthly performance report and planning call',
    ], 'Content volume and platforms are confirmed before work starts. Original photography, video production, advertising spend and round-the-clock community support are separate.'),
  ],
  'monthly-seo': [
    monthly('starter', 'Starter', [
      'Initial site review', 'Research & tracking for up to 5 target keywords',
      'Optimize up to 2 existing pages per month', 'Monthly report',
    ], '1 website; existing content only. No articles or developer work.'),
    monthly('advanced', 'Advanced', [
      'Review of existing website content and search performance', 'Research & tracking for up to 10 target keywords',
      'Optimize up to 4 existing pages per month', 'Monthly report with prioritized recommendations',
    ], '1 website with access to agreed analytics and search tools. New articles, developer fixes, paid placements and website redesign are quoted separately. Search rankings are not guaranteed.'),
    monthly('pro', 'Pro', [
      'Ongoing website and search performance review', 'Research & tracking for up to 20 target keywords',
      'Optimize up to 8 existing pages per month', 'Monthly report and strategy review call',
    ], '1 website; agreed existing pages and content. New content production, major technical fixes and paid link placements are separate. Search rankings and traffic outcomes are not guaranteed.'),
  ],
  'monthly-email': [
    monthly('starter', 'Starter', [
      '2 email campaigns', 'Copywriting & template-based layout', 'Scheduling & monthly report',
    ], '1 account; up to 1,000 subscribed contacts. No automation.'),
    monthly('advanced', 'Advanced', [
      '4 email campaigns per month', 'Copywriting & branded template-based layouts',
      'Basic audience segmentation using existing subscriber data', 'Scheduling & monthly performance report',
    ], '1 email platform account; up to 2,500 subscribed contacts. Client supplies a permission-based mailing list. Platform subscriptions, custom integrations and automation builds are separate.'),
    monthly('pro', 'Pro', [
      '6 email campaigns per month', 'Copywriting, branded layouts & audience segmentation',
      'Subject-line testing where supported by the platform', 'Monthly report and campaign planning call',
    ], '1 email platform account; up to 5,000 subscribed contacts. Client supplies approved offers and a permission-based list. Platform subscriptions, custom integrations and new automation builds are quoted separately.'),
  ],
  'one-time-social-media': [
    project('account-audit', 'Account Audit', [
      'Review of your social media presence', 'Content and profile observations', 'Prioritized recommendations',
    ], 'Review and recommendations only. Ongoing posting, design and implementation are quoted separately.'),
    project('profile-setup', 'Profile Setup', [
      'Setup or refinement of agreed social media profiles', 'Profile image, cover and business information setup',
      'Profile checklist and account handover',
    ], 'Platforms and profile count are confirmed in your quote. Client supplies brand assets and account access. Ongoing posting, verification approvals and paid campaigns are separate.'),
    project('content-batch', 'Content Batch', [
      'A coordinated batch of static social media graphics', 'Captions based on an agreed content brief',
      'Delivery of approved files and a suggested posting order',
    ], 'Asset count, formats and revision rounds are agreed before work starts. Photography, video, ongoing scheduling and account management are separate.'),
  ],
  'one-time-seo': [
    project('website-audit', 'Website Audit', [
      'Review of the agreed website pages', 'On-page and technical SEO observations', 'Prioritized action plan',
    ], 'Audit and recommendations only. Developer fixes, content creation and ongoing tracking are separate.'),
    project('keyword-research', 'Keyword Research', [
      'Research around agreed services and target audiences', 'Keyword grouping by topic and search intent',
      'Recommended target pages and content opportunities',
    ], 'Research scope, market and keyword count are confirmed in your quote. Content writing, implementation and ongoing rank tracking are separate.'),
    project('on-page-optimization', 'On-Page Optimization', [
      'Review of agreed existing website pages', 'Updates to approved titles, descriptions, headings and internal links',
      'Summary of changes and next-step recommendations',
    ], 'Page count and CMS access are agreed in advance. New page design, long-form copywriting and developer fixes are separate. Search rankings are not guaranteed.'),
  ],
  'one-time-email': [
    project('account-setup', 'Account Setup', [
      'Email platform account configuration', 'Brand styling in a reusable template', 'Setup handover checklist',
    ], 'Platform and setup scope confirmed in your quote. Subscription fees and custom integrations are separate.'),
    project('email-template-design', 'Email Template Design', [
      'A branded reusable email template', 'Mobile layout checks in the agreed email platform',
      'Template handover with editing guidance',
    ], 'Template count and revision rounds are agreed before work starts. Platform subscriptions, campaign copywriting, custom code and sending are separate unless included in your quote.'),
    project('single-campaign', 'Single Campaign', [
      'Copywriting and layout for one agreed email campaign', 'Link checks and a test send',
      'Scheduling in the agreed email platform',
    ], 'Client supplies approved offers, brand assets and a permission-based subscriber list. Platform fees, list acquisition and ongoing reporting are separate.'),
    project('welcome-sequence', 'Welcome Sequence', [
      'Planning for an agreed subscriber welcome journey', 'Copywriting and template-based email layouts',
      'Setup and testing of the agreed welcome automation',
    ], 'Email count, triggers and platform capabilities are confirmed in your quote. Subscription fees, custom integrations and ongoing optimization are separate.'),
  ],
  'one-time-branding': [
    project('logo-design', 'Logo Design', [
      'Logo concepts based on an agreed creative brief', 'Refinement of the selected logo direction',
      'Final logo files in agreed print and digital formats',
    ], 'Concept count, revision rounds and file formats confirmed in your quote. Brand naming, trademark registration and a full style guide are separate.',
    'One design direction. Client supplies business facts and brand assets.'),
    project('graphic-design', 'Graphic Design', [
      'Design of agreed print or digital materials', 'Artwork aligned with your existing brand',
      'Final files in the agreed sizes and formats',
    ], 'Deliverables and revision rounds are agreed in your quote. Printing, stock licensing, copywriting and brand identity development are separate.'),
    project('brand-style-guide', 'Brand Style Guide', [
      'Guidelines for using your approved logo', 'Brand color and typography specifications',
      'Practical examples for consistent brand presentation',
    ], 'Guide length and application examples are confirmed in your quote. Logo redesign, naming, trademark work and ongoing design production are separate.'),
  ],
}

export const marketingSeeds = marketingGroups.map(group => ({ ...group, plans: plansByGroup[group.id] }))
