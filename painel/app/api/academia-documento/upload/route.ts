// Autoriza o navegador do super-admin a enviar um documento da academia (o contrato dela com a
// plataforma) direto ao Vercel Blob, privado. PDF ou foto, até 20 MB, na pasta da academia.
import type { NextRequest } from 'next/server'
import { GYM_DOC_TYPES, MAX_GYM_DOC_BYTES, isGymDocPathFor } from '@/lib/gym-docs.ts'
import { signedUpload } from '@/lib/upload-server.ts'

export const POST = (req: NextRequest) => signedUpload(req, {
  label: 'contratos de academia', contentTypes: Object.keys(GYM_DOC_TYPES), maxBytes: MAX_GYM_DOC_BYTES, isPathFor: isGymDocPathFor
})
