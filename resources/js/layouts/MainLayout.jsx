
import Navbar from "../components/Navbar";

export default function MainLayout({ children, cartCount, onBasketClick }) {
    return (
        <div className="min-h-screen overflow-x-clip bg-[#f4ead8] font-sans text-[#201a15]">
            <Navbar cartCount={cartCount} onBasketClick={onBasketClick} />
            <main>{children}</main>
        </div>
    );
}
