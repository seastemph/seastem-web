import { createBrowserRouter, replace } from 'react-router'
import MainLayout from './layouts/MainLayout.jsx'
import HomePage from './pages/HomePage/index.jsx'
import AboutPage from './pages/AboutPage/index.jsx'
import ServicesPage from './pages/ServicesPage/index.jsx'
import PortfolioPage from './pages/PortfolioPage/index.jsx'
import FAQsPage from './pages/FAQsPage/index.jsx'
import ContactPage from './pages/ContactPage/index.jsx'
import NotFoundPage from './pages/NotFoundPage/index.jsx'

const adminComponent = () => import('./pages/AdminPage/index.jsx').then(module => module.default)

const placeholderMetadata = (title) => ({
  title: `${title} | Seastem`,
  description: `The Seastem ${title.toLowerCase()} page is coming soon.`,
  noindex: true,
})

const router = createBrowserRouter([
  {
    path: '/',
    Component: MainLayout,
    hydrateFallbackElement: <p role="status">Loading…</p>,
    children: [
      {
        index: true,
        Component: HomePage,
        handle: {
          title: 'Seastem | Your Partner in Digital Growth',
          description: 'A sea of possibilities lies ahead. Discover digital marketing, website design, and development with Seastem, your partner in digital growth.',
          noindex: false,
        },
      },
      {
        path: 'about',
        Component: AboutPage,
        handle: {
          title: 'About Us | Seastem',
          description: 'Learn how Seastem helps small and growing businesses with websites, marketing, and automation, starting with their needs.',
          noindex: false,
        },
      },
      {
        path: 'services',
        Component: ServicesPage,
        handle: {
          title: 'Website & Marketing Services | Seastem',
          description: 'Explore Seastem’s website and marketing services, from UI/UX design and custom applications to social media, SEO, and email marketing.',
          noindex: false,
        },
      },
      {
        path: 'packages',
        loader: ({ request }) => {
          const marketing = new URL(request.url).searchParams.get('type') === 'marketing'
          return replace(marketing ? '/services#marketing-services' : '/services#packages')
        },
      },
      {
        path: 'admin',
        lazy: { Component: adminComponent },
        handle: {
          title: 'Package editor | Seastem',
          description: 'Manage Seastem website packages.',
          noindex: true,
        },
      },
      {
        path: 'admin/portfolio',
        lazy: { Component: adminComponent },
        handle: {
          title: 'Portfolio editor | Seastem',
          description: 'Manage Seastem portfolio projects.',
          noindex: true,
        },
      },
      {
        path: 'portfolio',
        Component: PortfolioPage,
        handle: {
          title: 'Our Portfolio | Seastem',
          description: 'Explore the websites, brands, and campaigns we’ve created at Seastem.',
          noindex: false,
        },
      },
      {
        path: 'portfolio/:slug',
        lazy: { Component: () => import('./pages/PortfolioPage/ProjectDetail.jsx').then(module => module.default) },
        handle: {
          title: 'Project | Seastem Portfolio',
          description: 'Explore this project from Seastem’s portfolio.',
          noindex: true,
        },
      },
      { path: 'faqs', Component: FAQsPage, handle: placeholderMetadata('FAQs') },
      {
        path: 'contact',
        Component: ContactPage,
        handle: {
          title: 'Contact Us | Seastem',
          description: 'Talk with Seastem about your business goals, website, marketing, or automation. Send us a message, email us, or give us a call.',
          noindex: false,
        },
      },
      {
        path: '*',
        Component: NotFoundPage,
        handle: {
          title: 'Page Not Found | Seastem',
          description: 'This page could not be found. Return to the Seastem homepage.',
          noindex: true,
        },
      },
    ],
  },
])

export default router
