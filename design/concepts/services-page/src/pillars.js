import webArt from '../art/web-presence.png'
import growthArt from '../art/marketing-growth.png'
import integrationArt from '../art/digital-integration.png'

export const pillars = [
  {
    id: 'web-presence', title: 'Web & Digital Presence', goal: 'Build my online presence',
    intro: 'Give customers a place to find you, understand your business, and buy online.',
    services: ['Websites', 'E-commerce', 'Maintenance', 'Deployment', 'Hosting'],
    art: webArt, packagesHref: '/packages?type=website',
  },
  {
    id: 'marketing-growth', title: 'Marketing & Growth', goal: 'Reach more customers',
    intro: 'Reach the people you want to serve and give them a reason to come back.',
    services: ['Social media', 'SEO', 'Advertising', 'Content', 'Email marketing'],
    art: growthArt, packagesHref: '/packages?type=marketing',
  },
  {
    id: 'digital-integration', title: 'Digital Integration', goal: 'Connect my tools',
    intro: 'Connect the tools behind your business and see where work can run more smoothly.',
    services: ['Analytics', 'AI', 'APIs', 'Integrations', 'Optimization'],
    art: integrationArt,
  },
]
