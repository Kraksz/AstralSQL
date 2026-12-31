# SQLite playground examples

In Astral SQL, select **Astral playground** and choose **Examples** in the tab bar. Search by topic or use the arrow keys and Enter. The example opens in its own editor. Use **Run query** to execute it. You can also copy the SQL from the files below.

These examples use the existing demo tables and only read data. The checks below apply to a fresh **browser** playground. The desktop app uses different sample values.

| Question | SQL | Check your result |
| --- | --- | --- |
| How many orders have each status? | [Orders by status](order-status.sql) | The three counts add up to 100. |
| Which products have fewer than 50 units? | [Low stock](low-stock.sql) | Four rows. Stellar monitor comes first with 21 units. |
| What is the stock worth in categories with at least two products? | [Inventory by category](inventory-by-category.sql) | Accessories leads with 5 products, 489 units and a value of 29,501. Audio and Lighting follow. |
| Which products sold the most units in completed orders? | [Top products](units-sold.sql) | Atlas USB hub and Voyager backpack each sold 24 units. Product ID breaks the tie. |
| Which products never appeared in a completed order? | [Unsold products](unsold-products.sql) | Six rows, including Stellar monitor, ordered by product ID. |
| How much had sold by the end of each day? | [Running sales](running-sales.sql) | The last row shows 1,461 for September 5 and 7,791 overall. |

## Try a change

In **Low stock**, replace `stock < 50` with `stock < 40` and run the query again. Only Stellar monitor and Solstice speakers remain. Change the comparison to `stock <= 41` to include Celestial lamp.

In **Inventory by category**, `SUM(stock * price)` adds up the value of each product's stock at its listed price. `WHERE` filters individual products before grouping. The product count is available only after `GROUP BY category`, so use `HAVING COUNT(*) >= 2` to filter whole categories. Raise the minimum to 3 and only Accessories remains.

In **Top products**, compare `SUM(i.quantity)` with `COUNT(*)`. The first counts units and the second counts order lines. A single line can contain several units.

In **Unsold products**, notice that `o.status = 'completed'` is checked inside the `NOT EXISTS` subquery rather than in an outer `WHERE` clause. Filtering inside the subquery asks "does this product have any *completed* order line?", so a product that only appears in `processing` or `shipped` orders — or has no order lines at all — still qualifies. Moving `o.status = 'completed'` outside a join would drop products with no matching rows or treat non-completed orders as sales.

## If your results differ

Check the active connection, the row filter and whether you selected only part of the SQL. The browser remembers changes to the demo database. To try the original data without clearing saved work, open the local playground in a fresh browser profile.

The [contribution guide](../../CONTRIBUTING.md#add-a-playground-example) explains how to add a query and check it against both SQLite engines.
