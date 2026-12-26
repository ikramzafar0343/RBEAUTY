const items = (count: number) => (count === 1 ? "1 item" : `${count} items`);

/** Says which part of a very large bag is not shown here. */
export function BagOverflowNote({ more, lost }: { more: number; lost: number }) {
  if (more === 0 && lost === 0) {
    return null;
  }
  return (
    <p className="cart-notice" role="status">
      Your bag is full.{" "}
      {more > 0 ? `${more} more ${more === 1 ? "item is" : "items are"} saved in your account and will appear here once you check out or remove something. ` : ""}
      {lost > 0 ? `${items(lost)} could not be added. Check out first, then add ${lost === 1 ? "it" : "them"} again.` : ""}
    </p>
  );
}
