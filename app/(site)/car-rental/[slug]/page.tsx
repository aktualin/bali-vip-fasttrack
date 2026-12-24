import {
  ProductDetail,
  productMetadata,
  type ProductProps,
} from "@/components/site/product-detail";

export function generateMetadata(props: ProductProps) {
  return productMetadata(props, "CAR_RENTAL");
}

export default function Page(props: ProductProps) {
  return <ProductDetail {...props} category="CAR_RENTAL" />;
}
