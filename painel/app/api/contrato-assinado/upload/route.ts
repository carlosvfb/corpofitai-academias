// Autoriza o navegador da equipe da academia a enviar um contrato assinado direto ao Vercel Blob.
// Só PDF ou foto, até 10 MB, na pasta da academia (lib/signed-contract.ts).
import type { NextRequest } from 'next/server'
import { MAX_SIGNED_BYTES, SIGNED_TYPES, isSignedPathFor } from '@/lib/signed-contract.ts'
import { signedUpload } from '@/lib/upload-server.ts'

export const POST = (req: NextRequest) => signedUpload(req, {
  label: 'contratos assinados', contentTypes: Object.keys(SIGNED_TYPES), maxBytes: MAX_SIGNED_BYTES, isPathFor: isSignedPathFor, staff: true
})
