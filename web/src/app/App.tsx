import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './Layout'
import RequireAuth from './components/RequireAuth'
import DashboardPage from './pages/DashboardPage'
import ProjectsPage from './pages/ProjectsPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import ProjectNewPage from './pages/ProjectNewPage'
import ProjectEditPage from './pages/ProjectEditPage'
import JournalPage from './pages/JournalPage'
import JournalEditPage from './pages/JournalEditPage'
import LoginPage from './pages/LoginPage'

// The React single-page app. Astro mounts it in the browser only
// (client:only in AppShell.astro), so it is never rendered on the server.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="journal" element={<RequireAuth><JournalPage /></RequireAuth>} />
          <Route path="dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
          <Route path="projects" element={<RequireAuth><ProjectsPage /></RequireAuth>} />
          <Route path="projects/new" element={<RequireAuth><ProjectNewPage /></RequireAuth>} />
          <Route path="projects/:id" element={<RequireAuth><ProjectDetailPage /></RequireAuth>} />
          <Route path="projects/:id/edit" element={<RequireAuth><ProjectEditPage /></RequireAuth>} />
          {/* Unknown paths under /journal and /projects. Astro answers every other unknown URL with its 404 page. */}
          <Route path="*" element={<p>Page not found.</p>} />
        </Route>
        <Route path="journal/new" element={<RequireAuth><JournalEditPage /></RequireAuth>} />
        <Route path="journal/:id" element={<JournalEditPage />} />
      </Routes>
    </BrowserRouter>
  )
}
