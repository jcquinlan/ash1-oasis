import { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './Layout'
import RequireAuth from './components/RequireAuth'
import HomePage from './pages/HomePage'
import BlogFeedPage from './pages/BlogFeedPage'
import BlogPostPage from './pages/BlogPostPage'
import DashboardPage from './pages/DashboardPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import ProjectNewPage from './pages/ProjectNewPage'
import ProjectEditPage from './pages/ProjectEditPage'
import JournalPage from './pages/JournalPage'
import JournalEditPage from './pages/JournalEditPage'
import LoginPage from './pages/LoginPage'
import { trackOutboundLinks } from './analytics'

// The React single-page app. Astro mounts it in the browser only
// (client:only in AppShell.astro), so it is never rendered on the server.
export default function App() {
  useEffect(() => trackOutboundLinks(), [])

  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<HomePage />} />
        <Route element={<Layout />}>
          <Route path="blog" element={<BlogFeedPage />} />
          <Route path="blog/:slug" element={<BlogPostPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="journal" element={<RequireAuth><JournalPage /></RequireAuth>} />
          <Route path="dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
          <Route path="projects" element={<RequireAuth><ProjectsPage /></RequireAuth>} />
          <Route path="projects/new" element={<RequireAuth><ProjectNewPage /></RequireAuth>} />
          <Route path="projects/:id" element={<RequireAuth><ProjectDetailPage /></RequireAuth>} />
          <Route path="projects/:id/edit" element={<RequireAuth><ProjectEditPage /></RequireAuth>} />
        </Route>
        <Route path="journal/new" element={<RequireAuth><JournalEditPage /></RequireAuth>} />
        <Route path="journal/:id" element={<JournalEditPage />} />
      </Routes>
    </BrowserRouter>
  )
}
