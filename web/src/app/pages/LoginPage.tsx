import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authClient, useSession } from '../lib/auth-client'
import { UMAMI_DISABLED_FLAG } from '../../scripts/analytics'
import { Card, Button, Input } from '../ui'
import styles from './LoginPage.module.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const { data: session } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Already signed in: go straight to the dashboard.
  useEffect(() => {
    if (session) navigate('/dashboard', { replace: true })
  }, [session, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const { error: authError } = await authClient.signIn.email({
      email,
      password,
    })

    setLoading(false)

    if (authError) {
      setError(authError.message || 'Invalid email or password')
      return
    }

    // Only the site owner signs in, so stop counting this browser's visits.
    localStorage.setItem(UMAMI_DISABLED_FLAG, '1')
    navigate('/dashboard')
  }

  return (
    <Card>
      <h2 className={styles.title}>Sign in</h2>
      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className={styles.error}>{error}</p>}
        <Button type="submit" variant="primary" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>
    </Card>
  )
}
