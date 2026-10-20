<?php
namespace App\Http\Requests;
use Illuminate\Foundation\Http\FormRequest;
class UpdateProductRequest extends FormRequest { public function authorize():bool{return true;} public function rules():array{return ['category_id'=>['sometimes','exists:categories,id'],'name'=>['sometimes','required','string','max:120'],'description'=>['nullable','string'],'image_url'=>['nullable','url','max:255'],'is_available'=>['sometimes','boolean'],'is_featured'=>['sometimes','boolean'],'sort_order'=>['sometimes','integer']];} }
