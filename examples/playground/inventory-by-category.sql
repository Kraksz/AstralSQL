SELECT category,
       COUNT(*) AS product_count,
       SUM(stock) AS total_units,
       SUM(stock * price) AS inventory_value
FROM products
GROUP BY category
HAVING COUNT(*) >= 2
ORDER BY inventory_value DESC, category;
