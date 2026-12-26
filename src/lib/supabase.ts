import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config'

const url = import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY || SUPABASE_KEY

/** null = modo local (sem conta, dados só neste aparelho) */
export const supabase = url && key
  ? createClient(url, key, { auth: { flowType: 'pkce' } })  // pkce usa ?code=, sem conflitar com as rotas em #
  : null
