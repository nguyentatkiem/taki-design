import {createHash, randomBytes, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

const derive = promisify(scrypt)
const week = 7 * 24 * 3600_000
export const tokenKey = () => randomBytes(32).toString('hex')
export const digest = value => createHash('sha256').update(value).digest('hex')
export function fail(status, message) { throw Object.assign(new Error(message), {status}) }

export function credential(req) {
  return req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
}
export function identify(req, state, ownerKey, owner) {
  const token = credential(req)
  if (!token) fail(401, 'Đăng nhập hoặc mở liên kết mời để vào nhóm.')
  const workspaceOwner = {...owner, name:state.accounts?.owner?.displayName || owner.name}
  if (token === ownerKey) return workspaceOwner
  const key = digest(token)
  const invited = state.members[key]
  if (invited && !state.accounts?.[invited.id]) return invited
  const session = state.sessions?.[key]
  if (session?.expires > Date.now()) {
    if (session.member === owner.id) return workspaceOwner
    const member = Object.values(state.members).find(m => m.id === session.member)
    if (member) return member
  }
  fail(401, 'Quyền truy cập đã hết hạn hoặc bị thu hồi. Hãy đăng nhập lại.')
}

const attempts = new Map()
const usernameOf = value => typeof value === 'string' ? value.trim().toLowerCase() : ''
export function limitLogin(address, username) {
  const now = Date.now()
  for (const [key, item] of attempts) if (item.until <= now) attempts.delete(key)
  // Many colleagues can share one address behind a team proxy.
  const name = usernameOf(username).slice(0,40)
  for (const [key, limit] of [['ip:'+address,120], ['user:'+address+'/'+name,10]]) {
    const item = attempts.get(key) || {count:0, until:now + 60_000}
    if (item.count >= limit || (!attempts.has(key) && attempts.size >= 4096)) fail(429, 'Hãy thử đăng nhập lại sau một phút.')
    item.count++
    attempts.set(key,item)
  }
}

export async function activate(state, member, {username, password, displayName}) {
  if (state.accounts?.[member.id]) fail(409, 'Tài khoản này đã có phương thức đăng nhập.')
  const name = usernameOf(username)
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name)) fail(400, 'Tên đăng nhập cần 3–40 ký tự gồm chữ thường, số, dấu chấm, gạch ngang hoặc gạch dưới.')
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) fail(400, 'Mật khẩu cần từ 10 đến 128 ký tự.')
  if (Object.values(state.accounts || {}).some(a => a.username === name)) fail(409, 'Tên đăng nhập đã được sử dụng.')
  if (member.role === 'owner' && (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 80)) fail(400, 'Nhập tên người duyệt (tối đa 80 ký tự).')
  const salt = randomBytes(16).toString('hex')
  const hash = await derive(password, salt, 64)
  state.accounts ??= {}
  state.accounts[member.id] = {username:name, salt, verifier:hash.toString('hex')}
  if (member.role === 'owner') state.accounts.owner.displayName = displayName.trim()
  return issueSession(state, member.id)
}

export async function login(state, {username, password}) {
  const name = usernameOf(username)
  const entry = Object.entries(state.accounts || {}).find(([,a]) => a.username === name)
  const account = entry?.[1]
  if (typeof password !== 'string' || password.length > 128) fail(401, 'Tên đăng nhập hoặc mật khẩu chưa đúng.')
  const hash = await derive(password, account?.salt || 'taki-team-unknown-account', 64)
  if (!account || !timingSafeEqual(hash, Buffer.from(account.verifier, 'hex'))) fail(401, 'Tên đăng nhập hoặc mật khẩu chưa đúng.')
  return issueSession(state, entry[0])
}

function issueSession(state, member) {
  const now = Date.now(), token = tokenKey()
  state.sessions ??= {}
  for (const [key, s] of Object.entries(state.sessions)) if (s.expires <= now) delete state.sessions[key]
  state.sessions[digest(token)] = {member, expires:now + week}
  return token
}
