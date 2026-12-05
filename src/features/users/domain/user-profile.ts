export const userColors = {
  black: '#000000',
  slate: '#475569',
  blue: '#476b9e',
  teal: '#357478',
  green: '#4d7257',
  amber: '#886827',
  rose: '#9b5365',
  purple: '#735a8e',
  terracotta: '#a45c40',
} as const

export type UserProfile = {
  firstName: string
  lastName: string
  color: (typeof userColors)[keyof typeof userColors]
}

export const getUserName = ({ firstName, lastName }: Pick<UserProfile, 'firstName' | 'lastName'>) =>
  [firstName, lastName].filter(Boolean).join(' ')
