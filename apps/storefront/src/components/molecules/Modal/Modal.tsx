import { CloseIcon } from "@/icons"

export const Modal = ({
  children,
  heading,
  onClose,
  footer,
  "data-testid": dataTestId,
}: {
  children: React.ReactNode
  heading: string
  onClose: () => void
  footer?: React.ReactNode
  "data-testid"?: string
}) => {
  return (
    <div
      className="fixed inset-0 w-full h-full flex justify-center z-30"
      dir="inherit"
      role="dialog"
      aria-modal="true"
      data-testid={dataTestId ?? 'modal'}
    >
      <div
        className="absolute h-full w-full bg-black/50"
        onClick={onClose}
      />
      <div className="absolute left-1/2 z-20 my-20 flex w-full max-h-[80vh] max-w-[600px] -translate-x-1/2 flex-col overflow-hidden rounded-sm bg-white shadow-lg">
        <div className="flex shrink-0 items-center justify-between border-b px-4 py-5 heading-md uppercase">
          {heading}
          <div onClick={onClose} className="cursor-pointer">
            <CloseIcon size={20} />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pt-5">{children}</div>
        {footer ? (
          <div className="shrink-0 border-t bg-white">{footer}</div>
        ) : null}
      </div>
    </div>
  )
}
