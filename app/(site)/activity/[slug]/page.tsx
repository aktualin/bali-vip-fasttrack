import {
  ProductDetail,
  productMetadata,
  type ProductProps,
} from "@/components/site/product-detail";

export function generateMetadata(props: ProductProps) {
  return productMetadata(props, "ACTIVITY");
}

export default function Page(props: ProductProps) {
  return <ProductDetail {...props} category="ACTIVITY" />;
}
