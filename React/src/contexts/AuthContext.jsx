import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import client from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadUser = useCallback(async () => {
    if (sessionStorage.getItem('portal_visitante')) {
      setUser({ nome: 'Visitante', email: 'visitante@sca-solutuions.com.br', perfil: 'Visitante', isVisitante: true })
      setLoading(false)
      return
    }
    const token = localStorage.getItem('portal_token')
    if (!token) {
      setLoading(false)
      return
    }
    try {
      const { data } = await client.get('/auth/me')
      if (data.ok) {
        setUser(data.usuario)
      } else {
        localStorage.removeItem('portal_token')
      }
    } catch {
      localStorage.removeItem('portal_token')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUser()
  }, [loadUser])

  const login = async (email, senha) => {
    const { data } = await client.post('/auth/login', { email, senha })
    if (data.ok) {
      localStorage.setItem('portal_token', data.token)
      setUser(data.usuario)
    }
    return data
  }

  const loginAsVisitante = () => {
    sessionStorage.setItem('portal_visitante', '1')
    setUser({ nome: 'Visitante', email: 'visitante@sca-solutuions.com.br', perfil: 'Visitante', isVisitante: true })
  }

  const logout = () => {
    localStorage.removeItem('portal_token')
    sessionStorage.removeItem('portal_visitante')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, loginAsVisitante, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
