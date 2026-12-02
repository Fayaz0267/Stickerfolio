// Label that rolls up on hover when it sits inside a .btn. The copy below is hidden from
// screen readers so the button's name is read once.
export default function Roll({ children }: { children: string }) {
  return (
    <span className="roll">
      <span className="roll-a">{children}</span>
      <span className="roll-b" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}