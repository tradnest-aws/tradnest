export default function UserLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="-mt-6 max-[720px]:mt-[75px]">{children}</div>
}
