export default function ProductWeight() {
    return null;
}
export const fragments = `
  fragment Product on Product {
    weight {
      value
      text
    }
  }
`;
