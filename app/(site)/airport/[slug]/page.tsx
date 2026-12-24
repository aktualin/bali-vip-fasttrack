import {
  ProductDetail,
  productMetadata,
  type ProductProps,
} from "@/components/site/product-detail";

export function generateMetadata(props: ProductProps) {
  return productMetadata(props, "AIRPORT_SERVICE");
}

export default function Page(props: ProductProps) {
  return <ProductDetail {...props} category="AIRPORT_SERVICE" />;
}
