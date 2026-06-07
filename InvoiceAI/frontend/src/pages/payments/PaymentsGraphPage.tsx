// src/pages/payments/PaymentsGraphPage.tsx
import { useState, useEffect } from 'react';

export default function PaymentsGraphPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch payments data for graph
    // This is a placeholder - implement actual API call
    setTimeout(() => {
      setData({
        monthly: [
          { month: 'Jan', collected: 50000, pending: 20000 },
          { month: 'Feb', collected: 75000, pending: 15000 },
          { month: 'Mar', collected: 60000, pending: 25000 },
          { month: 'Apr', collected: 90000, pending: 10000 },
          { month: 'May', collected: 85000, pending: 12000 },
        ],
      });
      setLoading(false);
    }, 1000);
  }, []);

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Payments Analytics</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-500 uppercase mb-2">Total Collected</h2>
          <div className="text-3xl font-bold text-green-600">$360,000</div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-sm font-semibold text-gray-500 uppercase mb-2">Pending Payments</h2>
          <div className="text-3xl font-bold text-yellow-600">$82,000</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Monthly Payment Trends</h2>
        <div className="h-64 flex items-end justify-around gap-2">
          {data.monthly.map((item: any) => (
            <div key={item.month} className="flex flex-col items-center gap-2">
              <div className="flex gap-1">
                <div 
                  className="w-8 bg-green-500 rounded-t"
                  style={{ height: `${item.collected / 1000}px` }}
                />
                <div 
                  className="w-8 bg-yellow-500 rounded-t"
                  style={{ height: `${item.pending / 1000}px` }}
                />
              </div>
              <span className="text-xs">{item.month}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-4 mt-4 justify-center">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500" />
            <span className="text-sm">Collected</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-yellow-500" />
            <span className="text-sm">Pending</span>
          </div>
        </div>
      </div>
    </div>
  );
}
