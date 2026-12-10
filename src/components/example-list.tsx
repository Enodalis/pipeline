// Couche présentation : composant piloté par ses props, il ne connaît pas la couche données.

export type ExampleListProps = {
  items: { id: string }[];
};

export function ExampleList({ items }: ExampleListProps) {
  if (items.length === 0) {
    return <p>Aucun élément</p>;
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.id}</li>
      ))}
    </ul>
  );
}
