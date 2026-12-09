import { clsx } from 'clsx'
import { ICON_MAP, ICON_LIST, EMOJI_GROUPS } from '@/lib/iconMap'

interface IconPickerProps {
  value: string
  onChange: (icon: string) => void
}

export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
      {EMOJI_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 text-sm text-label-3">{group.label}</p>
          <div className="flex flex-wrap gap-1">
            {group.icons.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onChange(emoji)}
                className={clsx(
                  'flex h-8 w-8 items-center justify-center rounded-md text-base transition-colors',
                  'hover:bg-fill-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
                  value === emoji ? 'bg-primary/15 ring-1 ring-primary/40' : 'bg-fill'
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ))}

      <div>
        <p className="mb-1.5 text-sm text-label-3">Ícones</p>
        <div className="flex flex-wrap gap-1">
          {ICON_LIST.map((name) => {
            const Icon = ICON_MAP[name]
            return (
              <button
                key={name}
                type="button"
                onClick={() => onChange(name)}
                title={name.replace('Icon', '')}
                className={clsx(
                  'flex h-8 w-8 items-center justify-center rounded-md transition-colors',
                  'hover:bg-fill-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40',
                  value === name
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-fill text-label-2'
                )}
              >
                <Icon className="h-4 w-4" />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
