// src/pages/client/ClientPaymentPage.tsx
import { useState, useEffect } from 'react';

export default function ClientPaymentPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch client's unpaid invoices
    // This is a placeholder - implement actual API call
    setTimeout(() => {
      setInvoices([
        { id: 1, invoiceNumber: 'INV-202501-0001', title: 'Website Redesign', totalAmount: 118000, balanceDue: 118000, dueDate: '2025-01-31' },
        { id: 2, invoiceNumber: 'INV-202502-0003', title: 'Mobile App Development', totalAmount: 75000, balanceDue: 75000, dueDate: '2025-02-28' },
        { id: 3, invoiceNumber: 'INV-202503-0002', title: 'UI/UX Design', totalAmount: 45000, balanceDue: 45000, dueDate: '2025-03-31' },
      ]);
      setLoading(false);
    }, 1000);
  }, []);

  const handlePayment = () => {
    // Implement payment logic
    alert(`Processing payment of $${amount} for invoice ${selectedInvoice?.invoiceNumber}`);
  };

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Make a Payment</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Select Invoice</h2>
          <div className="space-y-3">
            {invoices.map((invoice) => (
              <div
                key={invoice.id}
                className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                  selectedInvoice?.id === invoice.id ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => {
                  setSelectedInvoice(invoice);
                  setAmount(invoice.balanceDue.toString());
                }}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold">{invoice.invoiceNumber}</div>
                    <div className="text-sm text-gray-600">{invoice.title}</div>
                    <div className="text-xs text-gray-500">Due: {invoice.dueDate}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">${invoice.balanceDue.toLocaleString()}</div>
                    <div className="text-xs text-gray-500">Balance Due</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Payment Details</h2>
          <div className="space-y-4">
            {selectedInvoice ? (
              <>
                <div>
                  <label className="block text-sm font-medium mb-2">Invoice</label>
                  <div className="p-3 bg-gray-50 rounded">{selectedInvoice.invoiceNumber}</div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">Amount Due</label>
                  <div className="p-3 bg-gray-50 rounded">${selectedInvoice.balanceDue.toLocaleString()}</div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">Payment Amount</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    max={selectedInvoice.balanceDue}
                    className="w-full p-3 border rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Payment Method</label>
                  <select className="w-full p-3 border rounded-lg">
                    <option>Credit Card</option>
                    <option>Debit Card</option>
                    <option>Bank Transfer</option>
                    <option>UPI</option>
                  </select>
                </div>

                <button 
                  className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                  onClick={handlePayment}
                  disabled={!amount || parseFloat(amount) <= 0}
                >
                  Pay ${amount}
                </button>
              </>
            ) : (
              <div className="text-center text-gray-500 py-8">
                Select an invoice to make a payment
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
