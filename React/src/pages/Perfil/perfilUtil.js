import { useEffect, useState } from 'react'
import { toast } from 'react-toastify'

export const moeda = (v) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const num = (v, d = 0) => (v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const pct = (v, total) => (total ? `${num((v / total) * 100, 1)}%` : '—')
export const tempo = (min) => {
  if (min === null || min === undefined) return '—'
  const m = Math.round(min)
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}
export const data = (v) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—')

const iso = (d) => d.toISOString().slice(0, 10)
export const periodoPadrao = (dias = 90) => {
  const hoje = new Date()
  return { dataInicio: iso(new Date(hoje.getTime() - (dias - 1) * 86400000)), dataFim: iso(hoje) }
}

/* Rótulos dos códigos do MotelPlus */
export const MODO = { 0: 'Período', 1: 'Pernoite', 3: 'Diária' }
// TipoConducao: significado a confirmar com a operação (carro, moto, a pé, táxi, app...)
export const CONDUCAO = { 0: 'Condução 0', 1: 'Condução 1', 2: 'Condução 2', 3: 'Condução 3', 4: 'Condução 4' }
export const TURNO = { 1: 'Manhã (06–11h)', 2: 'Tarde (12–17h)', 3: 'Noite (18–23h)', 4: 'Madrugada (00–05h)' }
export const TURNO_CURTO = { 1: 'Manhã', 2: 'Tarde', 3: 'Noite', 4: 'Madrugada' }
export const DIA = { 1: 'Domingo', 2: 'Segunda', 3: 'Terça', 4: 'Quarta', 5: 'Quinta', 6: 'Sexta', 7: 'Sábado' }

export const SEGMENTOS = [
  { chave: 'Gastronomia', campo: 'gastronomia', cor: '#556ee6', icone: 'bx-restaurant', desc: 'Pratos, carnes, peixes, café da manhã' },
  { chave: 'Celebração', campo: 'celebracao', cor: '#e83e8c', icone: 'bx-wine', desc: 'Espumantes, vinhos, eróticos, enxoval' },
  { chave: 'Festa', campo: 'festa', cor: '#f1b44c', icone: 'bx-beer', desc: 'Cervejas e destilados' },
  { chave: 'Básico', campo: 'basico', cor: '#50a5f1', icone: 'bx-droplet', desc: 'Água, refrigerante, higiene, snacks' },
  { chave: 'Sem consumo', campo: 'semConsumo', cor: '#adb5bd', icone: 'bx-block', desc: 'Nenhum item consumido' },
]

// Busca dados de uma API do perfil, recarregando quando os parâmetros mudam.
// "carregando" = a última resposta ainda não corresponde aos parâmetros atuais.
export function usePerfil(fn, params) {
  const chave = JSON.stringify(params ?? {})
  const [estado, setEstado] = useState({ chave: null, dados: null })

  useEffect(() => {
    let vivo = true
    fn(params)
      .then(({ data: d }) => {
        if (d.codAcao !== 0) throw new Error(d.msgInterna || d.msgExterna)
        if (vivo) setEstado({ chave, dados: d })
      })
      .catch((e) => {
        toast.error(e.message)
        if (vivo) setEstado((s) => ({ ...s, chave }))
      })
    return () => { vivo = false }
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps

  return { dados: estado.dados, carregando: estado.chave !== chave }
}


