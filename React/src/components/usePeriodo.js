import { useState } from 'react'

const CHAVE = 'filtro_periodo'

function lerSalvo() {
  try {
    const p = JSON.parse(sessionStorage.getItem(CHAVE))
    return p?.dataInicio && p?.dataFim ? p : null
  } catch { return null }
}

// Período compartilhado entre as telas: o que for escolhido em uma vale nas outras enquanto a aba estiver aberta.
// Sem escolha do usuário, cada tela usa o seu próprio padrão.
export function usePeriodo(padrao) {
  const [periodo, setPeriodo] = useState(() => lerSalvo() ?? padrao)
  const escolher = (p) => {
    sessionStorage.setItem(CHAVE, JSON.stringify(p))
    setPeriodo(p)
  }
  return [periodo, escolher]
}
