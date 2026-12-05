import type { UserProfile } from '@/features/users/domain/user-profile'

export function UserAvatar({
  user,
  className = 'size-8 text-sm',
}: {
  user: UserProfile
  className?: string
}) {
  const initials =
    `${Array.from(user.firstName)[0] ?? ''}${Array.from(user.lastName)[0] ?? ''}`.toLocaleUpperCase()
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${className}`}
      style={{ backgroundColor: user.color, color: `contrast-color(${user.color})` }}
    >
      {initials}
    </span>
  )
}
