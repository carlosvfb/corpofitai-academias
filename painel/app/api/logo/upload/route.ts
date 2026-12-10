// Autoriza o navegador do super-admin a enviar o logo de uma academia direto ao Vercel Blob.
// Só PNG, JPEG ou WebP, até 1 MB, na pasta da academia (lib/logo.ts).
import type { NextRequest } from 'next/server'
import { LOGO_TYPES, MAX_LOGO_BYTES, isLogoPathFor } from '@/lib/logo.ts'
import { signedUpload } from '@/lib/upload-server.ts'

export const POST = (req: NextRequest) => signedUpload(req, {
  label: 'logos', contentTypes: LOGO_TYPES, maxBytes: MAX_LOGO_BYTES, isPathFor: isLogoPathFor
})
