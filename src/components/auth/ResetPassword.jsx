import { useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function ResetPassword() {
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
    } else {
      setDone(true)
    }
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/logo.png" alt="Produlog" className="w-12 h-12 mx-auto mb-4" />
          <h1 className="text-2xl font-semibold">Set new password</h1>
          <p className="text-sm text-gray-500 mt-1">Enter your new password below</p>
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <p className="text-green-600 bg-green-50 p-4 rounded-xl text-sm">Password updated successfully!</p>
            <a href="/" className="inline-block text-sm text-blue-600 hover:text-blue-700 font-medium">
              Go to Produlog &rarr;
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="New password (min 6 characters)"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none transition-all"
              required
              minLength={6}
            />
            {error && <p className="text-red-500 text-xs bg-red-50 p-3 rounded-xl">{error}</p>}
            <button className="w-full bg-gray-900 text-white py-3 rounded-xl hover:bg-gray-800 text-sm font-medium transition-colors">
              Update password
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
