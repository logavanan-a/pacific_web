import { StoreProvider } from "@/components/Store";
import { Header } from "@/components/Header";
import { Show } from "@/components/Show";
import { CollectionSections } from "@/components/CollectionSections";

/**
 * The storefront combines the animated collection intro with shop, editorial,
 * product, review, and upcoming-drop sections.
 */
export default function Page() {
  return (
    <StoreProvider>
      {/* <Loader />
      <Cursor /> */}
      <Header />
      <main>
        <Show />
        <CollectionSections />
      </main>
    </StoreProvider>
  );
}
