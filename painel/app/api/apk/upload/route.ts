// Autoriza o navegador do super-admin a enviar um APK direto ao Vercel Blob (privado). Uma função da
// Vercel não recebe mais que 4,5 MB por requisição; o arquivo nunca passa por aqui, só o pedido de
// permissão. A permissão vale para um caminho só, na pasta da academia, só .apk e até 300 MB.
import type { NextRequest } from 'next/server'
import { APK_CONTENT_TYPES, MAX_APK_BYTES, isApkPathFor } from '@/lib/apk.ts'
import { signedUpload } from '@/lib/upload-server.ts'

export const POST = (req: NextRequest) => signedUpload(req, {
  label: 'APKs', contentTypes: APK_CONTENT_TYPES, maxBytes: MAX_APK_BYTES, isPathFor: isApkPathFor
})
