export const ES3_DEFAULT_PASSWORD = 'emuMqG3bLYJ938ZDCfieWJ'

async function deriveKey(password, salt) {
  const km = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password),
    { name: 'PBKDF2' }, false, ['deriveKey']
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100, hash: 'SHA-1' },
    km,
    { name: 'AES-CBC', length: 128 },
    false,
    ['decrypt']
  )
}

export async function decryptES3(arrayBuffer, password = ES3_DEFAULT_PASSWORD) {
  const bytes = new Uint8Array(arrayBuffer)
  if (bytes.length <= 16) throw new Error('Arquivo muito pequeno para ser um save válido.')
  const iv         = bytes.slice(0, 16)
  const ciphertext = bytes.slice(16)
  const key        = await deriveKey(password, iv)
  let dec
  try { dec = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, ciphertext) }
  catch { throw new Error('Falha na desencriptação: senha errada ou arquivo inválido.') }
  const text = new TextDecoder('utf-8').decode(dec)
  try { return JSON.parse(text) }
  catch { throw new Error('Dados desencriptados não são JSON válido.') }
}

// Converts large integers (> 2^53) to strings before JSON.parse to avoid
// float64 precision loss. TBH UniqueIds are ~6e17, above MAX_SAFE_INTEGER.
function safeParse(jsonStr) {
  // Replace large integers (≥16 digits) after : [ or , to prevent float64 precision loss.
  // equippedItemIds is an array — elements appear after [ and , not just :
  const safe = jsonStr.replace(/([:\[,]\s*)(\d{16,})/g, '$1"$2"')
  return JSON.parse(safe)
}

export function parsePlayerSave(raw) {
  const psd = raw.PlayerSaveData
  if (!psd) throw new Error('Nenhum dado de jogador encontrado no save.')
  return typeof psd.value === 'string' ? safeParse(psd.value) : (psd.value ?? psd)
}
