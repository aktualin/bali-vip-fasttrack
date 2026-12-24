import {
  ProductDetail,
  productMetadata,
  type ProductProps,
} from "@/components/site/product-detail";

export function generateMetadata(props: ProductProps) {
  return productMetadata(props, "TOUR_PACKAGE");
}

export default function Page(props: ProductProps) {
  return <ProductDetail {...props} category="TOUR_PACKAGE" />;
}
