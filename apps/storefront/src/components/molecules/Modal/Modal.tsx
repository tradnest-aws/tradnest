import { CloseIcon } from "@/icons"

export const Modal = ({
  children,
  heading,
  onClose,
  "data-testid": dataTestId,
}: {
  children: React.ReactNode
  heading: string
  onClose: () => void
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
      <div className="absolute z-20 my-20 w-full max-h-[80vh] max-w-[600px] overflow-y-auto rounded-sm bg-white py-5 shadow-lg">
        <div className="uppercase flex justify-between items-center heading-md border-b px-4 pb-5">
          {heading}
          <div onClick={onClose} className="cursor-pointer">
            <CloseIcon size={20} />
          </div>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>
  )
}
