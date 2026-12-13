export default function ProductWeight() {
    return null;
}
export const fragments = `
  fragment Product on Product {
    attributes: attributeIndex {
      attributeCode
      optionText
    }
  }
`;

