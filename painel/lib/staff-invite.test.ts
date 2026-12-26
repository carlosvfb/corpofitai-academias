import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inviteHowTo, pendingInviteLine } from './staff-invite.ts'

test('reception and manager start in the panel, the professor in the app', () => {
  assert.match(inviteHowTo('reception', 'r@x.com', 'Recepção', 'https://p.app'), /https:\/\/p\.app\/login\/academias/)
  assert.match(inviteHowTo('manager', 'm@x.com', 'Gerente', 'https://p.app'), /login\/academias/)
  assert.match(inviteHowTo('professor', 'p@x.com', 'Professor', 'https://p.app'), /app da academia/)
  assert.match(pendingInviteLine('reception'), /no painel/)
  assert.match(pendingInviteLine('professor'), /no app/)
})
