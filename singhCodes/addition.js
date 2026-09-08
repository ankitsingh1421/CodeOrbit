 let num1 
 let nums2
   num1 = document.getElementById("num1").value;
   nums2 = document.getElementById("num2").value;

function addNumbers() {
    console.log(num1,nums2);
  const sum =  parseInt(num1) + parseInt(nums2);
  console.log(sum);
  document.getElementById("add").textContent = "Result: " + sum;
}
