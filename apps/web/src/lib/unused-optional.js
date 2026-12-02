// Stands in for optional packages a dependency imports lazily for features Capybara never calls
// (x402 payments inside the Coinbase SDK). If one of these ever runs, it fails loudly here.
export default {};
