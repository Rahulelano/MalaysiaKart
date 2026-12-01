import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { useApp } from '../context/AppContext';
import ProductCard from '../components/ProductCard';
import { Empty, Loader } from '../components/ui';

export default function Wishlist() {
  const { user } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => {
    api('/users/wishlist').then(setItems).catch(() => setItems([]));
  }, [user.wishlist]);

  if (!items) return <Loader />;
  return (
    <div>
      <section>
        <h2>My Wishlist ({items.length})</h2>
        {items.length === 0 ? (
          <Empty icon="♡" title="Your wishlist is empty"><Link to="/products" className="btn btn-primary">Discover products</Link></Empty>
        ) : (
          <div className="grid">{items.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        )}
      </section>
    </div>
  );
}
